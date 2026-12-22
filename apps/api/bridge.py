"""Domain bridge allowing FastAPI v2 to reuse BenchmarkWatcher's Python modules.

Keeps all existing data formats (JSON commodities, SQLite public-library,
global-reference files, workspace.sqlite3, Fernet provider encryption, and
deterministic SEC financials) 100% compatible for zero-downtime migration.
"""
from __future__ import annotations

import csv
import io
import json
import math
import os
import re
import secrets
import sqlite3
import time
from collections import defaultdict
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path
from typing import Any, Optional

from cryptography.fernet import Fernet, InvalidToken
from werkzeug.security import check_password_hash, generate_password_hash

from app import create_app
from app.analysis_providers import PROVIDERS, test_key
from app.api_usage import preferences as usage_preferences, usage_summary
from app.company_answers import local_answer, provider_answer
from app.company_financials import build_company_report, calculate_company, display_value
from app.data_handler import build_market_summary, get_all_commodities, get_commodity
from app.global_reference import (
    ACCESS,
    READINESS,
    TYPES as REFERENCE_TYPES,
    _catalogs as ref_catalogs,
    _data_directory as ref_data_directory,
    _points as ref_points,
    safe_json,
)
from app.homepage import homepage_coverage
from app.public_library import (
    DATASET_NAMES,
    _datasets as lib_datasets,
    _detail as lib_detail,
    _search as lib_search_expr,
    _taxonomy_notices as lib_taxonomy_notices,
    connection as lib_connection,
    source_value,
)
from app.routes import VALID_RANGES, filter_commodities, validate_range, validate_since
from app.sec_client import SECError, search_companies
from app.workspace_store import db as workspace_db, digest as ws_digest, read_key, reserve_analysis, save_key
from scripts.public_data_policy import public_sql
from scripts.public_data_store import SOURCES, decode_metadata


DUMMY_PASSWORD_HASH = generate_password_hash(secrets.token_urlsafe(24))


def _csv_safe(value: Any) -> str:
    text = str(value)
    return "'" + text if text.startswith(("=", "+", "-", "@", "\t", "\r")) else text


def _compute_distribution(history: list[dict[str, Any]], bins: int = 12) -> list[dict[str, Any]]:
    prices = [float(p["price"]) for p in history if isinstance(p.get("price"), (int, float)) and math.isfinite(p["price"])]
    if not prices:
        return []
    lo, hi = min(prices), max(prices)
    if hi <= lo:
        return [{"start": round(lo, 4), "end": round(hi, 4), "count": len(prices)}]
    width = (hi - lo) / bins
    counts = [0] * bins
    for price in prices:
        idx = min(bins - 1, int((price - lo) / width))
        counts[idx] += 1
    return [
        {
            "start": round(lo + i * width, 4),
            "end": round(lo + (i + 1) * width, 4),
            "count": counts[i],
        }
        for i in range(bins)
    ]


def _compute_monthly_summary(history: list[dict[str, Any]]) -> list[dict[str, Any]]:
    buckets: dict[tuple[int, int], list[float]] = defaultdict(list)
    for point in history:
        d = point.get("date", "")
        p = point.get("price")
        if len(d) >= 7 and isinstance(p, (int, float)) and math.isfinite(p):
            try:
                year, month = int(d[:4]), int(d[5:7])
                buckets[(year, month)].append(float(p))
            except ValueError:
                continue
    rows = []
    for (year, month) in sorted(buckets.keys()):
        vals = buckets[(year, month)]
        rows.append({
            "year": year,
            "month": month,
            "average": round(sum(vals) / len(vals), 4),
            "count": len(vals),
        })
    return rows[-36:]


def _compute_derived_stats(item: dict[str, Any], history: list[dict[str, Any]]) -> dict[str, Any]:
    derived = dict(item.get("derived", {}).get("descriptive_stats", {}) or {})
    prices = [float(p["price"]) for p in history if isinstance(p.get("price"), (int, float)) and math.isfinite(p["price"])]
    if not prices:
        return derived

    latest = prices[-1]

    def delta(offset: int) -> tuple[Optional[float], Optional[float]]:
        if len(prices) <= offset:
            return None, None
        base = prices[-1 - offset]
        diff = round(latest - base, 6)
        pct = round(((latest - base) / base) * 100.0, 4) if base != 0 else None
        return diff, pct

    if derived.get("abs_change_1_obs") is None:
        a1, p1 = delta(1)
        derived["abs_change_1_obs"] = a1
        derived["pct_change_1_obs"] = p1
    if derived.get("abs_change_30_obs") is None:
        a30, p30 = delta(min(30, len(prices) - 1)) if len(prices) > 1 else (None, None)
        derived["abs_change_30_obs"] = a30
        derived["pct_change_30_obs"] = p30
    if derived.get("abs_change_1y_obs") is None:
        step = min(252, len(prices) - 1) if item.get("frequency") == "daily" else min(12, len(prices) - 1)
        a1y, p1y = delta(step) if len(prices) > 1 else (None, None)
        derived["abs_change_1y_obs"] = a1y
        derived["pct_change_1y_obs"] = p1y

    derived["high"] = round(max(prices), 4)
    derived["low"] = round(min(prices), 4)
    derived["average"] = round(sum(prices) / len(prices), 4)
    derived["observation_count"] = len(prices)
    return derived


def _downsample_sparkline(history: list[dict[str, Any]], max_points: int = 36) -> list[dict[str, Any]]:
    if not history:
        return []
    if len(history) <= max_points:
        return [{"date": p["date"], "price": float(p["price"])} for p in history if "date" in p and "price" in p]
    step = (len(history) - 1) / (max_points - 1)
    sampled = []
    for i in range(max_points):
        p = history[round(i * step)]
        if "date" in p and "price" in p:
            sampled.append({"date": p["date"], "price": float(p["price"])})
    return sampled


def _clean_notices(notices: list[dict[str, Any]]) -> list[dict[str, Any]]:
    cleaned = []
    for item in notices:
        text = str(item.get("notice", ""))
        text = (
            text.replace("\u0093", "\u201c")
            .replace("\u0094", "\u201d")
            .replace("\u0091", "\u2018")
            .replace("\u0092", "\u2019")
            .replace("\u0096", "\u2013")
            .replace("\u0097", "\u2014")
        )
        cleaned.append({"notice": text, "url": str(item.get("url", ""))})
    return cleaned


def _normalize_commodity(item: dict[str, Any], *, include_history: bool = False) -> dict[str, Any]:
    raw_history = item.get("history") or []
    spark = _downsample_sparkline(raw_history, 36)
    out = {
        "id": str(item.get("id", "")),
        "name": str(item.get("name", "")),
        "category": str(item.get("category", "other")),
        "price": float(item["price"]) if isinstance(item.get("price"), (int, float)) else None,
        "date": item.get("date"),
        "prev_price": float(item["prev_price"]) if isinstance(item.get("prev_price"), (int, float)) else None,
        "prev_date": item.get("prev_date"),
        "change": float(item["change"]) if isinstance(item.get("change"), (int, float)) else None,
        "change_percent": float(item["change_percent"]) if isinstance(item.get("change_percent"), (int, float)) else None,
        "currency": str(item.get("currency") or "USD"),
        "unit": str(item.get("unit") or ""),
        "frequency": str(item.get("frequency") or "daily"),
        "source_name": str(item.get("source_name") or ""),
        "source_url": str(item.get("source_url") or ""),
        "source_type": str(item.get("source_type") or ""),
        "updated_at": item.get("updated_at"),
        "sparkline": spark,
    }
    if include_history:
        out["history"] = [
            {"date": p["date"], "price": float(p["price"])}
            for p in raw_history
            if "date" in p and isinstance(p.get("price"), (int, float))
        ]
    return out


class DomainBridge:
    """Thread-safe wrapper around BenchmarkWatcher's domain modules."""

    def __init__(self, flask_config: Any = None):
        self.flask_app = create_app() if flask_config is None else create_app(flask_config)

    @contextmanager
    def ctx(self):
        with self.flask_app.app_context():
            yield

    @property
    def workspace_enabled(self) -> bool:
        return bool(self.flask_app.config.get("WORKSPACE_ENABLED"))

    # --- Commodities & Overview ---

    def list_commodities(
        self,
        *,
        date_range: str = "1Y",
        category: Optional[str] = None,
        since: Optional[str] = None,
        include_history: bool = False,
    ) -> dict[str, Any]:
        valid_range = validate_range(date_range)
        validated_since = validate_since(since) if since else None
        if since and validated_since is None:
            raise ValueError("Invalid since parameter. Use YYYY-MM-DD between 2000-01-01 and today.")

        with self.ctx():
            # Always load with history internally so sparklines populate cleanly without extra disk reads
            raw_items = filter_commodities(
                valid_range,
                category,
                since=validated_since,
                include_history=True,
            )
            all_items = get_all_commodities(date_range=valid_range, include_history=False)
            categories = sorted({str(c.get("category", "other")) for c in all_items})
            normalized = [_normalize_commodity(item, include_history=include_history) for item in raw_items]
            summary = self._build_rich_summary(normalized) if not validated_since else None

        return {
            "data": normalized,
            "meta": {
                "count": len(normalized),
                "range": valid_range,
                "category": category,
                "since": validated_since,
                "partial": validated_since is not None,
                "include_history": include_history,
                "categories": categories,
                "summary": summary,
            },
        }

    def _build_rich_summary(self, items: list[dict[str, Any]]) -> dict[str, Any]:
        up = down = flat = unavailable = 0
        dates = []
        movers = []
        for item in items:
            if item.get("date"):
                dates.append(item["date"])
            pct = item.get("change_percent")
            if pct is None:
                unavailable += 1
            elif pct > 0:
                up += 1
                movers.append(item)
            elif pct < 0:
                down += 1
                movers.append(item)
            else:
                flat += 1
        risers = sorted([m for m in movers if (m.get("change_percent") or 0) > 0], key=lambda x: x["change_percent"], reverse=True)[:5]
        fallers = sorted([m for m in movers if (m.get("change_percent") or 0) < 0], key=lambda x: x["change_percent"])[:5]
        return {
            "total": len(items),
            "up": up,
            "down": down,
            "flat": flat,
            "unavailable": unavailable,
            "latest_date": max(dates) if dates else None,
            "top_risers": risers,
            "top_fallers": fallers,
        }

    def get_commodity_detail(self, commodity_id: str) -> Optional[dict[str, Any]]:
        if not re.fullmatch(r"[a-z0-9_-]{1,80}", commodity_id):
            return None
        with self.ctx():
            item = get_commodity(commodity_id)
            if not item:
                return None
            history = [
                {"date": p["date"], "price": float(p["price"])}
                for p in (item.get("history") or [])
                if "date" in p and isinstance(p.get("price"), (int, float))
            ]
            normalized = _normalize_commodity(item, include_history=True)
            normalized["history"] = history
            normalized["derived_stats"] = _compute_derived_stats(item, history)
            normalized["distribution"] = _compute_distribution(history)
            normalized["monthly_summary"] = _compute_monthly_summary(history)
            normalized["source_steps"] = [
                {
                    "stage": "Publisher",
                    "label": normalized["source_name"] or normalized["source_type"] or "Public benchmark publisher",
                    "detail": normalized["source_url"] or "Scheduled public series snapshot",
                },
                {
                    "stage": "Archive",
                    "label": f"{len(history):,} retained observations ({normalized['frequency']})",
                    "detail": f"Unit: {normalized['currency']} / {normalized['unit'] or 'unit'}",
                },
                {
                    "stage": "Verification",
                    "label": f"Latest observation {normalized['date'] or 'unavailable'}",
                    "detail": "Exact backend arithmetic; missing dates preserved as gaps.",
                },
            ]
            return normalized

    def export_commodity_csv(self, commodity_id: str) -> Optional[tuple[str, str]]:
        detail = self.get_commodity_detail(commodity_id)
        if not detail:
            return None
        out = io.StringIO()
        writer = csv.writer(out)
        writer.writerow(["date", "price", "currency", "unit", "frequency", "source_name", "source_url"])
        for pt in detail["history"]:
            writer.writerow([
                _csv_safe(pt["date"]),
                pt["price"],
                _csv_safe(detail["currency"]),
                _csv_safe(detail["unit"]),
                _csv_safe(detail["frequency"]),
                _csv_safe(detail["source_name"]),
                _csv_safe(detail["source_url"]),
            ])
        return f"{commodity_id}.csv", out.getvalue()

    def get_overview(self) -> dict[str, Any]:
        with self.ctx():
            cov = homepage_coverage()
            comm_list = self.list_commodities(date_range="1Y", include_history=False)
            items = comm_list["data"]
            preferred = ["brent_oil", "brent_fred", "gold", "copper", "wti_oil", "silver"]
            by_id = {c["id"]: c for c in items}
            featured = [by_id[k] for k in preferred if k in by_id][:4]
            if len(featured) < 3:
                for c in items:
                    if c not in featured:
                        featured.append(c)
                    if len(featured) >= 3:
                        break
            cov_out = dict(cov)
            cov_out["commodity_count"] = len(items)
            return {
                "coverage": cov_out,
                "featured": featured,
                "market_summary": comm_list["meta"]["summary"] or self._build_rich_summary(items),
            }

    # --- Public Data Library ---

    def list_library_datasets(self) -> list[dict[str, Any]]:
        with self.ctx():
            cov = homepage_coverage()
            return cov.get("datasets", [])

    def list_library_series(
        self,
        *,
        q: str = "",
        source: str = "",
        dataset: str = "",
        indicator: str = "",
        entity: str = "",
        company: bool = False,
        page: int = 1,
        page_size: int = 40,
    ) -> dict[str, Any]:
        q = q.strip()[:120]
        source = source.strip()[:20]
        dataset = dataset.strip()[:60]
        indicator = indicator.strip()[:180]
        entity_id = entity.strip()[:80]
        page = max(1, min(page, 25000))
        page_size = max(1, min(page_size, 100))
        if source and source not in SOURCES:
            raise ValueError("Choose a saved publisher.")
        source = "sec" if company else source
        grouped = company and not entity_id

        with self.ctx():
            with lib_connection() as conn:
                datasets_raw = lib_datasets(conn)
                applicable = [row for row in datasets_raw if (row["source"] == "sec") == company]
                datasets_out = [
                    {
                        "source": d["source"],
                        "publisher": SOURCES.get(d["source"], d["source"]),
                        "dataset": d["dataset"],
                        "name": DATASET_NAMES.get(d["dataset"], d["dataset"]),
                        "checked_at": d.get("checked_at"),
                        "series_count": d.get("series_count", 0),
                        "entity_count": d.get("entity_count", 0),
                        "indicator_count": d.get("indicator_count", 0),
                        "observation_count": d.get("observation_count", 0),
                    }
                    for d in applicable
                ]
                if dataset and (source, dataset) not in {(d["source"], d["dataset"]) for d in applicable}:
                    raise ValueError("Choose a saved dataset and its publisher.")

                where = ["s.entity_type='company'" if company else "s.entity_type='country'", "s.observation_count>0", public_sql("s.")]
                args: list[Any] = []
                for key, value in [("source", source), ("dataset", dataset), ("indicator_id", indicator), ("entity_id", entity_id)]:
                    if value:
                        where.append(f"s.{key}=?")
                        args.append(value)

                small_search = False
                if q:
                    match = lib_search_expr(q) or '"__no_search_tokens__"'
                    if conn:
                        small_search = (
                            len(
                                conn.execute(
                                    "SELECT rowid FROM series_search WHERE series_search MATCH ? LIMIT ?",
                                    (match, page_size + 1),
                                ).fetchall()
                            )
                            <= page_size
                        )
                    where.append("s.rowid IN (SELECT rowid FROM series_search WHERE series_search MATCH ?)")
                    args.append(match)

                clause = " WHERE " + " AND ".join(where)
                count_expr = "COUNT(DISTINCT s.entity_id)" if grouped else "COUNT(*)"
                total = conn.execute(f"SELECT {count_expr} FROM series s {clause}", args).fetchone()[0] if conn else 0
                pages = max(1, (total + page_size - 1) // page_size)
                page = min(page, pages)
                offset = (page - 1) * page_size

                if grouped:
                    sql = (
                        "SELECT s.entity_id, MIN(s.entity_name) AS entity_name, COUNT(*) AS series_count, "
                        "SUM(s.observation_count) AS observation_count, MAX(s.checked_at) AS checked_at "
                        f"FROM series s {clause} GROUP BY s.entity_id ORDER BY entity_name, s.entity_id LIMIT ? OFFSET ?"
                    )
                    raw_rows = [dict(r) for r in conn.execute(sql, [*args, page_size, offset])] if conn else []
                    rows_out = [
                        {
                            "source": "sec",
                            "publisher": SOURCES.get("sec", "SEC"),
                            "entity_type": "company",
                            "entity_id": r["entity_id"],
                            "entity_name": r["entity_name"],
                            "series_count": r["series_count"],
                            "observation_count": r["observation_count"] or 0,
                            "checked_at": r.get("checked_at"),
                        }
                        for r in raw_rows
                    ]
                    notices = _clean_notices(lib_taxonomy_notices(rows_out, company_directory=True))
                else:
                    sql = (
                        "WITH page AS ("
                        f"SELECT s.rowid FROM series s {clause} ORDER BY s.entity_name, s.indicator_name, s.id LIMIT ? OFFSET ?"
                        ") "
                        "SELECT s.*, latest.metadata AS latest_metadata, latest.source_url AS latest_source_url "
                        "FROM page JOIN series s ON s.rowid=page.rowid "
                        "LEFT JOIN observations latest ON latest.series_id=s.id AND latest.period=s.last_period "
                        "ORDER BY s.entity_name, s.indicator_name, s.id"
                    )
                    raw_rows = [dict(r) for r in conn.execute(sql, [*args, page_size, offset])] if conn else []
                    rows_out = []
                    for r in raw_rows:
                        meta = decode_metadata(r.pop("latest_metadata") or "{}")
                        rows_out.append({
                            "id": r["id"],
                            "source": r["source"],
                            "publisher": SOURCES.get(r["source"], r["source"]),
                            "dataset": r["dataset"],
                            "dataset_name": DATASET_NAMES.get(r["dataset"], r["dataset"]),
                            "entity_type": r["entity_type"],
                            "entity_id": r["entity_id"],
                            "entity_name": r["entity_name"],
                            "indicator_id": r["indicator_id"],
                            "indicator_name": r["indicator_name"],
                            "unit": r.get("unit") or "",
                            "last_period": r.get("last_period"),
                            "last_value": r.get("last_value"),
                            "last_display_value": source_value({"metadata": meta, "value": r.get("last_value")}),
                            "last_status": meta.get("flag", meta.get("status", "")),
                            "last_note": meta.get("note", meta.get("footnote", "")),
                            "observation_count": r.get("observation_count", 0),
                            "checked_at": r.get("checked_at"),
                            "source_url": r.get("latest_source_url") or r.get("source_url"),
                            "attribution": r.get("attribution"),
                            "license": r.get("license"),
                            "metadata": decode_metadata(r.get("metadata") or "{}"),
                        })
                    notices = _clean_notices(lib_taxonomy_notices(rows_out, company_directory=False))

                entity_name = None
                if entity_id and company and conn:
                    ent = conn.execute(
                        "SELECT entity_name FROM series WHERE source=? AND entity_id=? LIMIT 1",
                        ("sec", entity_id),
                    ).fetchone()
                    if not ent:
                        raise KeyError("Company not found")
                    entity_name = ent[0]

        return {
            "records": rows_out,
            "datasets": datasets_out,
            "pagination": {
                "page": page,
                "pages": pages,
                "total": total,
                "start": (page - 1) * page_size + 1 if total else 0,
                "end": min(page * page_size, total),
                "page_size": page_size,
            },
            "company": company,
            "grouped": grouped,
            "entity_id": entity_id or None,
            "entity_name": entity_name,
            "taxonomy_notices": notices,
        }

    def get_library_series_detail(self, identifier: str) -> Optional[dict[str, Any]]:
        if not re.fullmatch(r"(?:worldbank|faostat|sec)_[a-f0-9]{32}", identifier):
            return None
        with self.ctx():
            try:
                rec = lib_detail(identifier)
            except Exception:
                return None
            return {
                "id": rec["id"],
                "source": rec["source"],
                "publisher": SOURCES.get(rec["source"], rec["source"]),
                "dataset": rec["dataset"],
                "dataset_name": DATASET_NAMES.get(rec["dataset"], rec["dataset"]),
                "entity_type": rec["entity_type"],
                "entity_id": rec["entity_id"],
                "entity_name": rec["entity_name"],
                "indicator_id": rec["indicator_id"],
                "indicator_name": rec["indicator_name"],
                "unit": rec.get("unit") or "",
                "observation_count": rec.get("observation_count", 0),
                "revision_count": rec.get("revision_count", 0),
                "checked_at": rec.get("checked_at"),
                "source_url": rec.get("source_url"),
                "attribution": rec.get("attribution"),
                "license": rec.get("license"),
                "metadata": rec.get("metadata") or {},
                "taxonomy_notices": lib_taxonomy_notices([rec]),
                "history": [
                    {
                        "period": pt["period"],
                        "date": pt["date"],
                        "value": float(pt["value"]),
                        "display_value": pt["display_value"],
                        "source_url": pt.get("source_url"),
                        "status": pt.get("status", ""),
                        "footnote": pt.get("footnote", ""),
                        "metadata": pt.get("metadata") or {},
                    }
                    for pt in rec.get("history", [])
                ],
            }

    def export_library_series_csv(self, identifier: str) -> Optional[tuple[str, str]]:
        detail = self.get_library_series_detail(identifier)
        if not detail:
            return None
        out = io.StringIO()
        writer = csv.writer(out)
        writer.writerow([
            "period", "value", "unit", "source_url", "source_metadata", "entity",
            "indicator", "publisher", "dataset", "attribution", "license", "series_metadata",
        ])
        for pt in detail["history"]:
            writer.writerow([
                _csv_safe(pt["period"]),
                pt["display_value"],
                _csv_safe(detail["unit"]),
                pt.get("source_url") or "",
                json.dumps(pt.get("metadata") or {}, ensure_ascii=False),
                _csv_safe(detail["entity_name"]),
                _csv_safe(detail["indicator_name"]),
                _csv_safe(detail["publisher"]),
                _csv_safe(detail["dataset"]),
                _csv_safe(detail.get("attribution") or ""),
                _csv_safe(detail.get("license") or ""),
                json.dumps(detail.get("metadata") or {}, ensure_ascii=False),
            ])
        return f"{identifier}.csv", out.getvalue()

    # --- Sources & Global References ---

    def get_sources_catalog(self) -> dict[str, Any]:
        with self.ctx():
            series, registry, _ = ref_catalogs(include_bulk=False)
            counts_by_source: dict[str, int] = defaultdict(int)
            for s in series:
                counts_by_source[s.get("source_id", "")] += 1
            publishers = []
            readiness_counts: dict[str, int] = defaultdict(int)
            access_counts: dict[str, int] = defaultdict(int)
            for src in registry.get("sources", []):
                status = src.get("status", "catalogued")
                cost = (src.get("access") or {}).get("cost_status", "access_not_verified")
                readiness_counts[status] += 1
                access_counts[cost] += 1
                notes_val = src.get("notes") or []
                notes_str = " ".join(notes_val) if isinstance(notes_val, list) else str(notes_val)
                publishers.append({
                    "id": src.get("id", ""),
                    "name": src.get("name", ""),
                    "country_or_region": src.get("region", ""),
                    "category": ", ".join(src.get("categories") or []),
                    "readiness": status,
                    "readiness_label": READINESS.get(status, status),
                    "access": cost,
                    "access_label": ACCESS.get(cost, cost),
                    "url": src.get("documentation_url") or src.get("api_base_url") or "",
                    "notes": notes_str,
                    "series_count": counts_by_source.get(src.get("id", ""), 0),
                })
            saved_datasets = self.list_library_datasets()
            return {
                "publishers": publishers,
                "saved_datasets": saved_datasets,
                "readiness_counts": dict(readiness_counts),
                "access_counts": dict(access_counts),
                "total_publishers": len(publishers),
            }

    def list_global_references(
        self,
        *,
        q: str = "",
        ref_type: str = "",
        page: int = 1,
        page_size: int = 30,
    ) -> dict[str, Any]:
        q = q.strip().lower()[:120]
        page = max(1, min(page, 5000))
        page_size = max(1, min(page_size, 100))
        with self.ctx():
            series, registry, _ = ref_catalogs(include_bulk=True)
            src_names = {s["id"]: s["name"] for s in registry.get("sources", [])}
            data_dir = ref_data_directory()
            populated = []
            countries = set()
            for item in series:
                if ref_type and item.get("reference_type") != ref_type:
                    continue
                summary = item.get("_saved_summary")
                if not summary:
                    payload = safe_json(data_dir / f"{item['id']}.json")
                    if not payload:
                        continue
                    pts = ref_points(payload)
                    if not pts:
                        continue
                    summary = {
                        "latest": pts[-1],
                        "count": len(pts),
                        "checked": str(payload.get("updated_at") or "")[:10] or None,
                    }
                country = item.get("country") or item.get("region") or ""
                if country:
                    countries.add(country)
                row = {
                    "id": item["id"],
                    "name": item.get("name", item["id"]),
                    "country": country,
                    "country_code": item.get("country_code", ""),
                    "reference_type": item.get("reference_type", ""),
                    "reference_type_label": REFERENCE_TYPES.get(item.get("reference_type", ""), item.get("reference_type", "")),
                    "source_id": item.get("source_id", ""),
                    "source_name": src_names.get(item.get("source_id", ""), item.get("source_id", "")),
                    "unit": item.get("unit", ""),
                    "frequency": item.get("frequency", ""),
                    "latest_date": summary["latest"]["date"],
                    "latest_period": summary["latest"]["period"],
                    "latest_value": float(summary["latest"]["price"]),
                    "observation_count": int(summary["count"]),
                    "checked_on": summary.get("checked"),
                }
                if q:
                    haystack = f"{row['name']} {row['country']} {row['source_name']} {row['reference_type_label']} {row['id']}".lower()
                    if not all(tok in haystack for tok in q.split()):
                        continue
                populated.append(row)
            populated.sort(key=lambda r: (r["country"], r["name"]))
            total = len(populated)
            pages = max(1, (total + page_size - 1) // page_size)
            page = min(page, pages)
            start_idx = (page - 1) * page_size
            slice_rows = populated[start_idx : start_idx + page_size]
            return {
                "records": slice_rows,
                "pagination": {
                    "page": page,
                    "pages": pages,
                    "total": total,
                    "start": start_idx + 1 if total else 0,
                    "end": min(start_idx + page_size, total),
                    "page_size": page_size,
                },
                "types": dict(REFERENCE_TYPES),
                "available": total,
                "country_count": len(countries),
            }

    def get_global_reference_detail(self, series_id: str) -> Optional[dict[str, Any]]:
        if not re.fullmatch(r"[a-z][a-z0-9_]{1,100}", series_id):
            return None
        with self.ctx():
            series, registry, _ = ref_catalogs(include_bulk=True)
            item = next((s for s in series if s["id"] == series_id), None)
            if not item:
                return None
            payload = safe_json(ref_data_directory() / f"{series_id}.json")
            if not payload:
                return None
            pts = ref_points(payload)
            if not pts:
                return None
            src_names = {s["id"]: s["name"] for s in registry.get("sources", [])}
            return {
                "id": item["id"],
                "name": item.get("name", item["id"]),
                "country": item.get("country") or item.get("region") or "",
                "country_code": item.get("country_code", ""),
                "reference_type": item.get("reference_type", ""),
                "reference_type_label": REFERENCE_TYPES.get(item.get("reference_type", ""), item.get("reference_type", "")),
                "source_id": item.get("source_id", ""),
                "source_name": src_names.get(item.get("source_id", ""), item.get("source_id", "")),
                "unit": item.get("unit", ""),
                "frequency": item.get("frequency", ""),
                "latest_date": pts[-1]["date"],
                "latest_period": pts[-1]["period"],
                "latest_value": float(pts[-1]["price"]),
                "observation_count": len(pts),
                "checked_on": str(payload.get("updated_at") or "")[:10] or None,
                "source_url": str(item.get("source_url") or payload.get("source_url") or ""),
                "license": str(item.get("license") or ""),
                "attribution": str(item.get("attribution") or ""),
                "notes": str(item.get("notes") or ""),
                "history": [{"date": p["date"], "period": p["period"], "price": float(p["price"])} for p in pts],
            }

    # --- Unified Command Search ---

    def unified_search(self, query: str) -> dict[str, Any]:
        q = query.strip()[:120]
        ql = q.lower()
        results: list[dict[str, Any]] = []

        pages = [
            {"id": "nav-home", "kind": "page", "title": "Commodity Benchmarks", "subtitle": "Historical benchmark table, cards, and sparklines", "href": "/", "badge": "Workspace", "meta": "Home"},
            {"id": "nav-data", "kind": "page", "title": "Country & Agriculture Data Library", "subtitle": "World Bank WDI & FAOSTAT histories", "href": "/data", "badge": "Library", "meta": "Datasets"},
            {"id": "nav-companies", "kind": "page", "title": "SEC Company Disclosures", "subtitle": "Public reporting companies by CIK", "href": "/companies", "badge": "Companies", "meta": "SEC"},
            {"id": "nav-references", "kind": "page", "title": "Global References", "subtitle": "Official exchange, inflation, and national statistics", "href": "/references", "badge": "Reference", "meta": "Official"},
            {"id": "nav-sources", "kind": "page", "title": "Source Catalog & Coverage", "subtitle": "33 publishers, reuse terms, and refresh dates", "href": "/sources", "badge": "Catalog", "meta": "Sources"},
            {"id": "nav-workspace", "kind": "page", "title": "Company Research Workspace", "subtitle": "Immutable SEC filing reports & Q&A", "href": "/workspace", "badge": "Account", "meta": "Workspace"},
            {"id": "nav-changelog", "kind": "page", "title": "Changelog & Release Notes", "subtitle": "Platform updates and data-catalog milestones", "href": "/changelog", "badge": "Updates", "meta": "Log"},
            {"id": "nav-blog", "kind": "page", "title": "Blog & Guides", "subtitle": "Guides to benchmarks, D3 visuals, and SEC filings", "href": "/blog", "badge": "Guides", "meta": "Blog"},
        ]

        commodities = self.list_commodities(date_range="1Y", include_history=False)["data"]
        for c in commodities:
            hay = f"{c['name']} {c['id']} {c['category']} {c['source_name']}".lower()
            if not ql or all(tok in hay for tok in ql.split()):
                price_str = f"{c['price']:,.2f} {c['currency']}" if c.get("price") is not None else "—"
                results.append({
                    "id": f"commodity-{c['id']}",
                    "kind": "commodity",
                    "title": c["name"],
                    "subtitle": f"{c['category'].title()} · {c['source_name'] or c['frequency']}",
                    "href": f"/commodity/{c['id']}",
                    "badge": c["category"],
                    "meta": price_str,
                })
            if len(results) >= 10:
                break

        datasets = self.list_library_datasets()
        for ds in datasets:
            hay = f"{ds['name']} {ds['publisher']} {ds['dataset']} {ds['source']}".lower()
            if not ql or all(tok in hay for tok in ql.split()):
                href = "/companies" if ds["source"] == "sec" else f"/data?source={ds['source']}&dataset={ds['dataset']}"
                results.append({
                    "id": f"dataset-{ds['source']}-{ds['dataset']}",
                    "kind": "dataset",
                    "title": ds["name"],
                    "subtitle": f"{ds['publisher']} · {ds['series_count']:,} histories",
                    "href": href,
                    "badge": ds["dataset"],
                    "meta": f"{ds['observation_count']:,} obs",
                })
            if len(results) >= 16:
                break

        for p in pages:
            hay = f"{p['title']} {p['subtitle']} {p['badge']}".lower()
            if not ql or all(tok in hay for tok in ql.split()):
                results.append(p)

        # Deep search across SEC companies, individual public-library series, and global references
        if len(q) >= 2:
            try:
                sec_hits = self.list_library_series(q=q, company=True, page=1, page_size=6)
                for row in sec_hits.get("records", []):
                    results.append({
                        "id": f"company-{row['entity_id']}",
                        "kind": "company",
                        "title": row["entity_name"],
                        "subtitle": f"SEC EDGAR · CIK {row['entity_id']}",
                        "href": f"/companies/{row['entity_id']}",
                        "badge": "SEC",
                        "meta": f"{row.get('series_count') or row.get('observation_count', 0):,} series",
                    })
            except Exception:
                pass

            try:
                lib_hits = self.list_library_series(q=q, company=False, page=1, page_size=6)
                for row in lib_hits.get("records", []):
                    if not row.get("id"):
                        continue
                    results.append({
                        "id": f"series-{row['id']}",
                        "kind": "dataset",
                        "title": f"{row['entity_name']} — {row.get('indicator_name') or row['id']}",
                        "subtitle": f"{row.get('publisher') or row.get('source', '')} · {row.get('dataset_name') or ''}",
                        "href": f"/data/{row['id']}",
                        "badge": row.get("dataset") or "Library",
                        "meta": str(row.get("last_period") or ""),
                    })
            except Exception:
                pass

            try:
                ref_hits = self.list_global_references(q=q, page=1, page_size=6)
                for row in ref_hits.get("records", []):
                    results.append({
                        "id": f"ref-{row['id']}",
                        "kind": "reference",
                        "title": row["name"],
                        "subtitle": f"{row.get('country') or ''} · {row.get('source_name') or ''}".strip(" ·"),
                        "href": f"/references/{row['id']}",
                        "badge": row.get("reference_type_label") or "Reference",
                        "meta": str(row.get("latest_period") or row.get("latest_date") or ""),
                    })
            except Exception:
                pass

        return {"query": q, "results": results[:36]}

    # --- Workspace (Authenticated Company Research) ---

    def _require_workspace(self):
        if not self.workspace_enabled:
            raise PermissionError("Workspace is not enabled on this server.")

    def get_workspace_user(self, session_token: Optional[str]) -> Optional[dict[str, Any]]:
        if not self.workspace_enabled or not session_token:
            return None
        with self.ctx():
            row = workspace_db().execute(
                "SELECT users.* FROM users JOIN sessions ON users.id=sessions.user_id "
                "WHERE token_hash=? AND expires_at>?",
                (ws_digest(session_token), int(time.time())),
            ).fetchone()
            return dict(row) if row else None

    def _issue_session(self, user_id: int) -> str:
        token = secrets.token_urlsafe(32)
        conn = workspace_db()
        with conn:
            conn.execute("DELETE FROM sessions WHERE expires_at < ?", (int(time.time()),))
            conn.execute(
                "INSERT INTO sessions VALUES (?, ?, ?)",
                (ws_digest(token), user_id, int(time.time()) + 7 * 86400),
            )
        return token

    def workspace_register(self, username: str, password: str) -> tuple[str, str, str]:
        self._require_workspace()
        uname = username.strip().lower()
        if not re.fullmatch(r"[a-z0-9][a-z0-9_.-]{2,39}", uname) or not (12 <= len(password) <= 256):
            raise ValueError("Use a 3–40 character username and a password of 12–256 characters.")
        recovery = secrets.token_urlsafe(24)
        with self.ctx():
            conn = workspace_db()
            try:
                with conn:
                    cur = conn.execute(
                        "INSERT INTO users(username,password_hash,recovery_hash,created_at) VALUES (?,?,?,?)",
                        (uname, generate_password_hash(password), ws_digest(recovery), int(time.time())),
                    )
                token = self._issue_session(cur.lastrowid)
                return uname, token, recovery
            except sqlite3.IntegrityError:
                raise ValueError("That username is unavailable.") from None

    def workspace_login(self, username: str, password: str) -> tuple[str, str]:
        self._require_workspace()
        uname = username.strip().lower()[:40]
        with self.ctx():
            row = workspace_db().execute("SELECT * FROM users WHERE username=?", (uname,)).fetchone()
            matches = check_password_hash(row["password_hash"] if row else DUMMY_PASSWORD_HASH, password[:257])
            if row and matches and len(password) <= 256:
                token = self._issue_session(row["id"])
                return row["username"], token
        raise ValueError("Username or password is incorrect.")

    def workspace_recover(self, username: str, recovery_code: str, password: str) -> tuple[str, str, str]:
        self._require_workspace()
        uname = username.strip().lower()[:40]
        if not (12 <= len(password) <= 256):
            raise ValueError("Use a password of 12–256 characters.")
        with self.ctx():
            conn = workspace_db()
            row = conn.execute("SELECT * FROM users WHERE username=?", (uname,)).fetchone()
            if not row or not secrets.compare_digest(ws_digest(recovery_code.strip()), row["recovery_hash"]):
                raise ValueError("Check your username and recovery code, and use a password of 12–256 characters.")
            replacement = secrets.token_urlsafe(24)
            with conn:
                conn.execute(
                    "UPDATE users SET password_hash=?, recovery_hash=? WHERE id=?",
                    (generate_password_hash(password), ws_digest(replacement), row["id"]),
                )
                conn.execute("DELETE FROM sessions WHERE user_id=?", (row["id"],))
            token = self._issue_session(row["id"])
            return row["username"], token, replacement

    def workspace_logout(self, session_token: Optional[str]) -> None:
        if not self.workspace_enabled or not session_token:
            return
        with self.ctx():
            conn = workspace_db()
            with conn:
                conn.execute("DELETE FROM sessions WHERE token_hash=?", (ws_digest(session_token),))

    def workspace_providers_info(self) -> list[dict[str, Any]]:
        descriptions = {
            "deepseek": "Optional commentary over bounded SEC report evidence using your own API key.",
            "typesafe": "Structured metric/period selection paired with exact local Python arithmetic.",
        }
        return [
            {
                "id": key,
                "label": meta if isinstance(meta, str) else meta.get("label", key.title()),
                "description": descriptions.get(key, ""),
                "models": [] if isinstance(meta, str) else meta.get("models", []),
            }
            for key, meta in PROVIDERS.items()
        ]

    def workspace_connections(self, user_id: int) -> list[dict[str, Any]]:
        with self.ctx():
            rows = workspace_db().execute(
                "SELECT provider, models, checked_at FROM provider_keys WHERE user_id=?",
                (user_id,),
            ).fetchall()
            return [
                {"provider": r["provider"], "models": json.loads(r["models"]), "checked_at": r["checked_at"]}
                for r in rows
            ]

    def workspace_connect_provider(self, user_id: int, provider: str, api_key: str, consent: bool) -> list[dict[str, Any]]:
        if provider not in PROVIDERS:
            raise ValueError("Choose a supported provider.")
        if not consent:
            raise ValueError("Confirm the provider connection test before saving your key.")
        with self.ctx():
            models = test_key(provider, api_key.strip())
            save_key(user_id, provider, api_key.strip(), models)
            return self.workspace_connections(user_id)

    def workspace_remove_provider(self, user_id: int, provider: str) -> list[dict[str, Any]]:
        with self.ctx():
            conn = workspace_db()
            with conn:
                conn.execute("DELETE FROM provider_keys WHERE user_id=? AND provider=?", (user_id, provider))
            return self.workspace_connections(user_id)

    def workspace_set_default_provider(self, user_id: int, provider: str) -> None:
        conns = self.workspace_connections(user_id)
        if provider not in {c["provider"] for c in conns}:
            raise ValueError("Connect this provider first.")
        with self.ctx():
            conn = workspace_db()
            with conn:
                conn.execute("UPDATE users SET default_provider=? WHERE id=?", (provider, user_id))

    def workspace_get_profile(self, user_id: int, period: str = "month") -> dict[str, Any]:
        p = "all" if period == "all" else "month"
        with self.ctx():
            return {
                "usage": usage_summary(user_id, p),
                "limits": usage_preferences(user_id),
            }

    def workspace_update_profile(self, user_id: int, daily_limit: int, paused: bool) -> dict[str, Any]:
        with self.ctx():
            limits = usage_preferences(user_id)
            if not (1 <= daily_limit <= limits["maximum"]):
                raise ValueError(f"Choose a request limit between 1 and {limits['maximum']}.")
            conn = workspace_db()
            with conn:
                conn.execute(
                    "INSERT INTO usage_preferences VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE "
                    "SET daily_limit=excluded.daily_limit, paused=excluded.paused",
                    (user_id, int(daily_limit), int(bool(paused))),
                )
            return self.workspace_get_profile(user_id)

    def workspace_search_companies(self, query: str) -> dict[str, Any]:
        with self.ctx():
            matches, stale = search_companies(query.strip()[:100])
            return {"companies": matches, "stale": stale}

    def workspace_list_reports(self, user_id: int) -> list[dict[str, Any]]:
        with self.ctx():
            rows = workspace_db().execute(
                "SELECT id, title, cik, created_at FROM company_reports WHERE user_id=? ORDER BY created_at DESC LIMIT 40",
                (user_id,),
            ).fetchall()
            return [dict(r) for r in rows]

    def workspace_open_report(self, user_id: int, cik: str) -> dict[str, Any]:
        if not re.fullmatch(r"\d{10}", cik):
            raise ValueError("CIK must be a 10-digit identifier.")
        with self.ctx():
            conn = workspace_db()
            count = conn.execute(
                "SELECT COUNT(*) FROM company_reports WHERE user_id=? AND created_at>?",
                (user_id, int(time.time()) - 86400),
            ).fetchone()[0]
            if count >= 30:
                raise PermissionError("You have reached the daily limit of 30 new report snapshots.")
            report = build_company_report(cik)
            report_id = secrets.token_urlsafe(18)
            with conn:
                conn.execute(
                    "INSERT OR IGNORE INTO company_reports VALUES (?,?,?,?,?,?,?)",
                    (report_id, user_id, cik, report["version"], report["company"], json.dumps(report, allow_nan=False), int(time.time())),
                )
            rec = conn.execute(
                "SELECT id, title, cik, created_at FROM company_reports WHERE user_id=? AND cik=? AND version=?",
                (user_id, cik, report["version"]),
            ).fetchone()
            return dict(rec)

    def workspace_get_report(self, user_id: int, report_id: str) -> Optional[dict[str, Any]]:
        with self.ctx():
            conn = workspace_db()
            row = conn.execute(
                "SELECT * FROM company_reports WHERE id=? AND user_id=?",
                (report_id, user_id),
            ).fetchone()
            if not row:
                return None
            report = json.loads(row["data"])
            messages = conn.execute(
                "SELECT id, question, provider, result, created_at FROM company_messages "
                "WHERE user_id=? AND report_id=? ORDER BY rowid DESC LIMIT 30",
                (user_id, report_id),
            ).fetchall()
            history = [
                {
                    "id": m["id"],
                    "question": m["question"],
                    "provider": m["provider"],
                    "result": json.loads(m["result"]),
                    "created_at": m["created_at"],
                }
                for m in reversed(messages)
            ]
            annual = sorted((p for p in report["periods"] if p["frequency"] == "annual"), key=lambda p: p["end"])
            latest = annual[-1] if annual else (report["periods"][-1] if report["periods"] else None)
            metrics_by_id = {m["id"]: m for m in report["metrics"]}
            highlights = []
            if latest:
                for k in ("revenue", "net_interest", "premiums", "operating_income", "net_income", "free_cash", "operating_cash"):
                    if k in metrics_by_id and latest["id"] in metrics_by_id[k]["values"]:
                        m = metrics_by_id[k]
                        val = m["values"][latest["id"]]
                        highlights.append({
                            "id": m["id"],
                            "label": m["label"],
                            "unit": m["unit"],
                            "value": val["value"],
                            "formatted": display_value(val["value"], m["unit"]),
                            "period": latest["label"],
                        })
                    if len(highlights) >= 4:
                        break
            return {
                "record": {"id": row["id"], "title": row["title"], "cik": row["cik"], "created_at": row["created_at"]},
                "report": report,
                "latest_period": latest,
                "highlights": highlights,
                "messages": history,
                "connections": self.workspace_connections(user_id),
            }

    def workspace_ask_report(
        self,
        user_id: int,
        report_id: str,
        *,
        question: str,
        provider: str = "local",
        previous_message_id: Optional[str] = None,
        consent: bool = False,
    ) -> dict[str, Any]:
        q = question.strip()
        if not (2 <= len(q) <= 1500):
            raise ValueError("Enter a question between 2 and 1,500 characters.")
        with self.ctx():
            conn = workspace_db()
            row = conn.execute(
                "SELECT * FROM company_reports WHERE id=? AND user_id=?",
                (report_id, user_id),
            ).fetchone()
            if not row:
                raise KeyError("Report not found")
            report = json.loads(row["data"])
            previous_metric = None
            if previous_message_id:
                prev = conn.execute(
                    "SELECT result FROM company_messages WHERE id=? AND user_id=? AND report_id=?",
                    (previous_message_id, user_id, report_id),
                ).fetchone()
                if prev is None:
                    raise ValueError("The previous answer is unavailable. Start a new topic.")
                previous_metric = json.loads(prev["result"]).get("metric_id")

            used_provider = "local"
            if provider == "local":
                result = local_answer(report, q, previous_metric)
            else:
                parts = provider.split(":", 1)
                if len(parts) != 2:
                    raise ValueError("Choose an available provider.")
                prov_name, model = parts
                connected = next((c for c in self.workspace_connections(user_id) if c["provider"] == prov_name), None)
                if not connected or model not in connected["models"]:
                    raise ValueError("Connect this provider in AI settings first.")
                if not consent:
                    raise ValueError("Confirm sharing this question and report evidence with your selected provider.")
                key = read_key(user_id, prov_name)
                reserve_analysis(user_id)
                result = provider_answer(report, q, prov_name, key, model, previous_metric)
                used_provider = prov_name

            message_id = secrets.token_urlsafe(18)
            now = int(time.time())
            with conn:
                conn.execute(
                    "INSERT INTO company_messages VALUES (?,?,?,?,?,?,?)",
                    (message_id, report_id, user_id, q, json.dumps(result, allow_nan=False), used_provider, now),
                )
            return {
                "id": message_id,
                "question": q,
                "provider": used_provider,
                "result": result,
                "created_at": now,
            }

    def workspace_calculate_report(
        self,
        user_id: int,
        report_id: str,
        *,
        metric: str,
        operation: str,
        start: Optional[str],
        end: Optional[str],
        frequency: str = "annual",
    ) -> dict[str, Any]:
        with self.ctx():
            row = workspace_db().execute(
                "SELECT * FROM company_reports WHERE id=? AND user_id=?",
                (report_id, user_id),
            ).fetchone()
            if not row:
                raise KeyError("Report not found")
            report = json.loads(row["data"])
            return {"result": calculate_company(report, metric, operation, start, end, frequency)}

    def workspace_export_report_csv(self, user_id: int, report_id: str) -> Optional[tuple[str, str]]:
        with self.ctx():
            row = workspace_db().execute(
                "SELECT * FROM company_reports WHERE id=? AND user_id=?",
                (report_id, user_id),
            ).fetchone()
            if not row:
                return None
            report = json.loads(row["data"])
            out = io.StringIO()
            writer = csv.writer(out)
            writer.writerow(["Company", "Metric", "Fiscal period", "Start", "End", "Unit", "Value", "Method", "Filing sources"])
            for m in report["metrics"]:
                for p in report["periods"]:
                    val = m["values"].get(p["id"])
                    if val:
                        writer.writerow([
                            _csv_safe(report["company"]),
                            _csv_safe(m["label"]),
                            p["label"],
                            val["start"] or "",
                            val["end"],
                            m["unit"],
                            val["value"],
                            _csv_safe(val["method"]),
                            " | ".join(s["url"] for s in val["sources"]),
                        ])
            return f"company-{report['cik']}-financials.csv", out.getvalue()
