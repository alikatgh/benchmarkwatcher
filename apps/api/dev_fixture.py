"""Isolated local fixture runner for FastAPI v2 + Next.js development and verification.

Seeds realistic synthetic multi-category commodities, World Bank/FAOSTAT/SEC
SQLite library series, global reference series, and simulated SEC filings for
the authenticated workspace—never touching production data.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import secrets
from datetime import date, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory

import uvicorn
from cryptography.fernet import Fernet

from app import analysis_providers, company_financials, sec_client
from apps.api.main import create_api_app
from scripts.public_data_store import LibraryWriter, series_id
from tests.e2e.reference_fixture import seed_references
from tests.e2e.workbook_fixture import provider_response
from tests.sec_fixture import fake_fetch

SYNTHETIC_COMMODITIES = [
    ("gold", "Gold", "precious", 2680.0, 2.35, 22.0, "USD", "troy oz", "daily", "Yahoo Finance (COMEX Futures)", "YAHOO", "https://finance.yahoo.com/quote/GC=F"),
    ("silver", "Silver", "precious", 31.2, 0.045, 0.85, "USD", "troy oz", "daily", "Yahoo Finance (COMEX Futures)", "YAHOO", "https://finance.yahoo.com/quote/SI=F"),
    ("platinum", "Platinum", "precious", 980.0, 0.55, 16.0, "USD", "troy oz", "daily", "Yahoo Finance (NYMEX Futures)", "YAHOO", "https://finance.yahoo.com/quote/PL=F"),
    ("brent_oil", "Crude Oil (Brent)", "energy", 74.5, 0.052, 2.9, "USD", "barrel", "daily", "U.S. EIA", "EIA", "https://www.eia.gov/dnav/pet/pet_pri_spt_s1_d.htm"),
    ("wti_oil", "Crude Oil (WTI)", "energy", 70.8, 0.048, 2.7, "USD", "barrel", "daily", "U.S. EIA", "EIA", "https://www.eia.gov/dnav/pet/pet_pri_spt_s1_d.htm"),
    ("natural_gas", "Natural Gas (Henry Hub)", "energy", 2.85, 0.0032, 0.34, "USD", "MMBtu", "daily", "U.S. EIA", "EIA", "https://www.eia.gov/dnav/ng/ng_pri_fut_s1_d.htm"),
    ("diesel", "Ultra-Low Sulfur Diesel", "energy", 2.38, 0.0014, 0.11, "USD", "gallon", "daily", "U.S. EIA", "EIA", "https://www.eia.gov/petroleum/"),
    ("copper", "Copper (Global Benchmark)", "metal", 9420.0, 9.8, 260.0, "USD", "metric ton", "monthly", "IMF / FRED", "FRED", "https://fred.stlouisfed.org/series/PCOPPUSDM"),
    ("aluminum", "Aluminum", "metal", 2480.0, 1.15, 65.0, "USD", "metric ton", "monthly", "IMF / FRED", "FRED", "https://fred.stlouisfed.org/series/PALUMUSDM"),
    ("nickel", "Nickel", "metal", 16200.0, -4.2, 410.0, "USD", "metric ton", "monthly", "IMF / FRED", "FRED", "https://fred.stlouisfed.org/series/PNICKUSDM"),
    ("zinc", "Zinc", "metal", 2890.0, 0.9, 95.0, "USD", "metric ton", "monthly", "IMF / FRED", "FRED", "https://fred.stlouisfed.org/series/PZINCUSDM"),
    ("iron_ore", "Iron Ore (62% Fe CFR China)", "metal", 104.5, -0.04, 5.2, "USD", "dry metric ton", "monthly", "IMF / FRED", "FRED", "https://fred.stlouisfed.org/series/PIORECRUSDM"),
    ("wheat", "Global Wheat", "agriculture", 224.0, -0.06, 9.5, "USD", "metric ton", "monthly", "IMF / FRED", "FRED", "https://fred.stlouisfed.org/series/PWHEAMTUSDM"),
    ("corn", "Maize (Corn)", "agriculture", 186.0, 0.08, 7.1, "USD", "metric ton", "monthly", "IMF / FRED", "FRED", "https://fred.stlouisfed.org/series/PMAIZMTUSDM"),
    ("coffee", "Coffee (Arabica)", "agriculture", 248.0, 0.34, 11.4, "USD", "cents/lb", "monthly", "IMF / FRED", "FRED", "https://fred.stlouisfed.org/series/PCOFFOTMUSDM"),
    ("cocoa", "Cocoa Beans", "agriculture", 7850.0, 5.6, 390.0, "USD", "metric ton", "monthly", "IMF / FRED", "FRED", "https://fred.stlouisfed.org/series/PCOCOUSDM"),
    ("soybeans", "Soybeans", "agriculture", 412.0, -0.09, 14.0, "USD", "metric ton", "monthly", "IMF / FRED", "FRED", "https://fred.stlouisfed.org/series/PSOYBUSDM"),
    ("all_commodities_index", "IMF All Commodities Index", "index", 166.4, 0.06, 4.1, "Index", "2016=100", "monthly", "IMF / FRED", "FRED", "https://fred.stlouisfed.org/series/PALLFNFINDEXM"),
]


def seed_fixture_directory(directory: Path) -> Path:
    today = date.today()
    for idx, (cid, name, category, base, drift, amp, currency, unit, freq, src_name, src_type, src_url) in enumerate(SYNTHETIC_COMMODITIES):
        n_points = 365 if freq == "daily" else 60
        history = []
        for i in range(n_points):
            if freq == "daily":
                obs_date = today - timedelta(days=n_points - 1 - i)
            else:
                months_ago = n_points - 1 - i
                y = today.year - ((months_ago + (12 - today.month)) // 12)
                m = ((today.month - 1 - months_ago) % 12) + 1
                obs_date = date(y, m, 1)
            wave = math.sin((i + idx * 3) * 0.14) * amp + math.cos((i + idx) * 0.05) * (amp * 0.45)
            val = max(0.05, round(base + i * drift + wave, 4))
            history.append({"date": obs_date.isoformat(), "price": val})

        payload = {
            "id": cid,
            "name": name,
            "category": category,
            "price": history[-1]["price"],
            "date": history[-1]["date"],
            "currency": currency,
            "unit": unit,
            "frequency": freq,
            "source_name": src_name,
            "source_url": src_url,
            "source_type": src_type,
            "updated_at": history[-1]["date"] + "T06:30:00Z",
            "history": history,
        }
        (directory / f"{cid}.json").write_text(json.dumps(payload), encoding="utf-8")

    # Seed global references
    seed_references(directory / "global-reference")

    # Seed public library SQLite (World Bank WDI, FAOSTAT QCL/RL, SEC frames)
    db_path = directory / "public-library.sqlite3"
    with LibraryWriter(db_path, "worldbank", "WDI") as writer:
        wb_rows = [
            ("USA", "United States", "NY.GDP.MKTP.CD", "GDP (current US$)", "USD", [23.3e12, 25.4e12, 27.3e12, 28.8e12, 29.7e12]),
            ("DEU", "Germany", "NY.GDP.MKTP.CD", "GDP (current US$)", "USD", [4.26e12, 4.08e12, 4.46e12, 4.59e12, 4.71e12]),
            ("JPN", "Japan", "NY.GDP.MKTP.CD", "GDP (current US$)", "USD", [5.01e12, 4.26e12, 4.21e12, 4.11e12, 4.24e12]),
            ("MNG", "Mongolia", "NY.GDP.MKTP.CD", "GDP (current US$)", "USD", [15.3e9, 17.1e9, 19.9e9, 21.8e9, 23.4e9]),
            ("USA", "United States", "FP.CPI.TOTL.ZG", "Consumer inflation (annual %)", "%", [4.70, 8.00, 4.12, 2.95, 2.48]),
            ("DEU", "Germany", "FP.CPI.TOTL.ZG", "Consumer inflation (annual %)", "%", [3.07, 6.87, 5.95, 2.26, 2.15]),
        ]
        for code, cname, ind_id, ind_name, unit, vals in wb_rows:
            writer.add_series(
                dict(
                    id=series_id("worldbank", code, ind_id, unit),
                    source="worldbank",
                    dataset="WDI",
                    entity_id=code,
                    entity_name=cname,
                    entity_type="country",
                    indicator_id=ind_id,
                    indicator_name=ind_name,
                    unit=unit,
                    frequency="annual",
                    source_url=f"https://data.worldbank.org/indicator/{ind_id}?locations={code}",
                    attribution="World Bank World Development Indicators (synthetic local preview)",
                    license="CC BY-4.0",
                    metadata={"definition": f"Annual historical series for {ind_name}."},
                ),
                [{"period": str(2021 + i), "value": v, "metadata": {"source_value": str(v)}} for i, v in enumerate(vals)],
            )

    with LibraryWriter(db_path, "faostat", "QCL") as writer:
        fao_rows = [
            ("BRA", "Brazil", "QCL.SOY.PROD", "Soybeans — Production quantity", "tonnes", [134.9e6, 120.7e6, 152.1e6, 147.4e6, 156.2e6]),
            ("USA", "United States", "QCL.WHT.PROD", "Wheat — Production quantity", "tonnes", [44.8e6, 44.9e6, 49.3e6, 53.6e6, 52.1e6]),
            ("CAN", "Canada", "QCL.WHT.PROD", "Wheat — Production quantity", "tonnes", [22.3e6, 34.3e6, 31.9e6, 34.6e6, 35.1e6]),
        ]
        for code, cname, ind_id, ind_name, unit, vals in fao_rows:
            writer.add_series(
                dict(
                    id=series_id("faostat", code, ind_id, unit),
                    source="faostat",
                    dataset="QCL",
                    entity_id=code,
                    entity_name=cname,
                    entity_type="country",
                    indicator_id=ind_id,
                    indicator_name=ind_name,
                    unit=unit,
                    frequency="annual",
                    source_url="https://www.fao.org/faostat/en/#data/QCL",
                    attribution="FAOSTAT Crops and livestock products (synthetic local preview)",
                    license="CC BY-NC-SA 3.0 IGO",
                    metadata={"definition": f"Annual agricultural output for {ind_name}."},
                ),
                [{"period": str(2021 + i), "value": v, "metadata": {"flag": "A", "source_value": str(v)}} for i, v in enumerate(vals)],
            )

    with LibraryWriter(db_path, "sec", "frames") as writer:
        sec_rows = [
            ("0000000001", "Example Devices (synthetic)", "Revenues", "Revenues (USD)", "USD", [600e6, 800e6, 1000e6, 1200e6, 1400e6]),
            ("0000000001", "Example Devices (synthetic)", "NetIncomeLoss", "Net income (USD)", "USD", [120e6, 160e6, 200e6, 240e6, 280e6]),
            ("0000000002", "Example Bank (synthetic)", "Assets", "Total assets (USD)", "USD", [1.2e9, 1.6e9, 2.0e9, 2.4e9, 2.8e9]),
        ]
        for cik, cname, concept, label, unit, vals in sec_rows:
            writer.add_series(
                dict(
                    id=series_id("sec", cik, concept, unit),
                    source="sec",
                    dataset="frames",
                    entity_id=cik,
                    entity_name=cname,
                    entity_type="company",
                    indicator_id=concept,
                    indicator_name=label,
                    unit=unit,
                    frequency="annual",
                    source_url="https://www.sec.gov/edgar/searchedgar/companysearch",
                    attribution="SEC EDGAR US-GAAP company frames (synthetic local preview)",
                    license="Public domain (US government)",
                    metadata={"cik": cik, "concept": concept},
                ),
                [{"period": f"CY{2021 + i}", "value": v, "metadata": {"end": f"{2021 + i}-12-31", "source_value": str(v)}} for i, v in enumerate(vals)],
            )

    return db_path


def create_fixture_api(directory: Path):
    db_path = seed_fixture_directory(directory)
    sec_client.fetch = fake_fetch
    company_financials.fetch = fake_fetch
    analysis_providers._send = provider_response

    class FixtureConfig:
        SECRET_KEY = "dev-fixture-secret-key-do-not-use-in-prod"
        JSON_DATA_DIR = str(directory)
        GLOBAL_REFERENCE_DATA_DIR = str(directory / "global-reference")
        PUBLIC_LIBRARY_DB = str(db_path)
        CACHE_TYPE = "SimpleCache"
        RATELIMIT_ENABLED = False
        WORKSPACE_ENABLED = True
        WORKBOOK_LIBRARY_ENABLED = False
        WORKSPACE_SESSION_SECRET = secrets.token_hex(32)
        WORKSPACE_ENCRYPTION_KEY = Fernet.generate_key().decode()
        WORKSPACE_COOKIE_SECURE = False
        WORKSPACE_DB = str(directory / "workspace.sqlite3")
        TESTING = True

    return create_api_app(FixtureConfig)


def main():
    parser = argparse.ArgumentParser(description="Run BenchmarkWatcher FastAPI v2 with synthetic fixture data.")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=int(os.getenv("API_V2_PORT", "8002")))
    args = parser.parse_args()

    with TemporaryDirectory(prefix="benchmarkwatcher-api-v2-") as tmp:
        api_app = create_fixture_api(Path(tmp))
        print(f"BenchmarkWatcher FastAPI v2 (synthetic fixture) listening on http://{args.host}:{args.port}", flush=True)
        uvicorn.run(api_app, host=args.host, port=args.port, log_level="info")


if __name__ == "__main__":
    main()
