"""BenchmarkWatcher FastAPI v2 application."""
from __future__ import annotations

import os
import secrets
from typing import Any, Optional

from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse

from app.sec_client import SECError
from apps.api.bridge import DomainBridge
from apps.api.content import BLOG_ARTICLES, CHANGELOG_ENTRIES
from apps.api.schemas import (
    AuthLoginRequest,
    AuthRecoverRequest,
    AuthRegisterRequest,
    AuthSuccessResponse,
    BlogArticle,
    ChangelogEntry,
    CommoditiesListResponse,
    CommodityDetailResponse,
    CompanyReportSummary,
    CompanySearchResponse,
    GlobalReferenceDetail,
    GlobalReferenceListResponse,
    HealthResponse,
    LibrarySeriesDetail,
    LibrarySeriesListResponse,
    OpenReportRequest,
    OverviewResponse,
    ProviderConnectRequest,
    ProviderDefaultRequest,
    ReportAskRequest,
    ReportCalculateRequest,
    SourcesCatalogResponse,
    UnifiedSearchResponse,
    UsagePreferencesRequest,
    WorkspaceSessionResponse,
)

SESSION_COOKIE = "bw_ws_session"
CSRF_COOKIE = "bw_ws_csrf"


def create_api_app(flask_config: Any = None) -> FastAPI:
    bridge = DomainBridge(flask_config)
    cookie_secure = os.getenv("WORKSPACE_LOCAL_HTTP") != "1"
    if flask_config is not None and hasattr(flask_config, "WORKSPACE_COOKIE_SECURE"):
        cookie_secure = bool(getattr(flask_config, "WORKSPACE_COOKIE_SECURE"))

    api = FastAPI(
        title="BenchmarkWatcher API",
        version="2.0.0",
        description=(
            "Typed OpenAPI 3.1 service for historical commodity benchmarks, "
            "World Bank & FAOSTAT country histories, SEC company disclosures, "
            "and the authenticated company research workspace."
        ),
        openapi_url="/api/v2/openapi.json",
        docs_url="/api/v2/docs",
        redoc_url="/api/v2/redoc",
    )
    api.state.bridge = bridge

    origins = [
        o.strip()
        for o in os.getenv(
            "API_CORS_ORIGINS",
            "http://localhost:3000,http://127.0.0.1:3000,https://benchmarkwatcher.online",
        ).split(",")
        if o.strip()
    ]
    api.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "X-CSRF-Token", "X-Internal-Key"],
    )

    @api.middleware("http")
    async def security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        if request.url.path.startswith("/api/v2/workspace"):
            response.headers["Cache-Control"] = "no-store, private"
            response.headers["X-Robots-Tag"] = "noindex, nofollow"
            response.headers["Vary"] = "Cookie"
        return response

    def _set_auth_cookies(response: Response, session_token: str) -> str:
        csrf = secrets.token_urlsafe(24)
        response.set_cookie(
            SESSION_COOKIE,
            session_token,
            max_age=7 * 86400,
            httponly=True,
            samesite="lax",
            secure=cookie_secure,
            path="/",
        )
        response.set_cookie(
            CSRF_COOKIE,
            csrf,
            max_age=7 * 86400,
            httponly=False,
            samesite="lax",
            secure=cookie_secure,
            path="/",
        )
        return csrf

    def _verify_csrf(request: Request) -> None:
        cookie_csrf = request.cookies.get(CSRF_COOKIE, "")
        header_csrf = request.headers.get("X-CSRF-Token", "")
        if not cookie_csrf or not header_csrf or not secrets.compare_digest(cookie_csrf, header_csrf):
            raise HTTPException(status_code=403, detail="CSRF verification failed. Reload the workspace and try again.")

    def require_user(request: Request) -> dict[str, Any]:
        if not bridge.workspace_enabled:
            raise HTTPException(status_code=503, detail="Research workspace is not enabled.")
        user = bridge.get_workspace_user(request.cookies.get(SESSION_COOKIE))
        if not user:
            raise HTTPException(status_code=401, detail="Sign in to access the research workspace.")
        return user

    # --- Public Health & Overview ---

    @api.get("/api/v2/health", response_model=HealthResponse, tags=["Health"])
    def health():
        return {"status": "ok", "api_version": "2.0", "workspace_enabled": bridge.workspace_enabled}

    @api.get("/api/v2/overview", response_model=OverviewResponse, tags=["Overview"])
    def overview():
        return bridge.get_overview()

    # --- Commodities ---

    @api.get("/api/v2/commodities", response_model=CommoditiesListResponse, tags=["Commodities"])
    def list_commodities(
        range: str = Query("1Y"),
        category: Optional[str] = Query(None),
        since: Optional[str] = Query(None),
        include_history: bool = Query(False),
    ):
        try:
            return bridge.list_commodities(
                date_range=range,
                category=category,
                since=since,
                include_history=include_history,
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from None

    @api.get("/api/v2/commodities/{commodity_id}", response_model=CommodityDetailResponse, tags=["Commodities"])
    def commodity_detail(commodity_id: str):
        detail = bridge.get_commodity_detail(commodity_id)
        if not detail:
            raise HTTPException(status_code=404, detail="Commodity not found")
        return {"data": detail}

    @api.get("/api/v2/commodities/{commodity_id}/export.csv", tags=["Commodities"])
    def commodity_csv(commodity_id: str):
        exported = bridge.export_commodity_csv(commodity_id)
        if not exported:
            raise HTTPException(status_code=404, detail="Commodity not found")
        filename, body = exported
        return PlainTextResponse(
            body,
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )

    # --- Public Data Library ---

    @api.get("/api/v2/library/datasets", tags=["Library"])
    def library_datasets():
        return {"datasets": bridge.list_library_datasets()}

    @api.get("/api/v2/library/series", response_model=LibrarySeriesListResponse, tags=["Library"])
    def library_series(
        q: str = Query(""),
        source: str = Query(""),
        dataset: str = Query(""),
        indicator: str = Query(""),
        entity: str = Query(""),
        company: bool = Query(False),
        page: int = Query(1, ge=1, le=25000),
        page_size: int = Query(40, ge=1, le=100),
    ):
        try:
            return bridge.list_library_series(
                q=q,
                source=source,
                dataset=dataset,
                indicator=indicator,
                entity=entity,
                company=company,
                page=page,
                page_size=page_size,
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from None
        except KeyError:
            raise HTTPException(status_code=404, detail="Entity not found") from None

    @api.get("/api/v2/library/series/{identifier}", response_model=LibrarySeriesDetail, tags=["Library"])
    def library_series_detail(identifier: str):
        detail = bridge.get_library_series_detail(identifier)
        if not detail:
            raise HTTPException(status_code=404, detail="Series not found")
        return detail

    @api.get("/api/v2/library/series/{identifier}/export.csv", tags=["Library"])
    def library_series_csv(identifier: str):
        exported = bridge.export_library_series_csv(identifier)
        if not exported:
            raise HTTPException(status_code=404, detail="Series not found")
        filename, body = exported
        return PlainTextResponse(
            body,
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )

    # --- Sources & Global References ---

    @api.get("/api/v2/sources", response_model=SourcesCatalogResponse, tags=["Sources"])
    def sources_catalog():
        return bridge.get_sources_catalog()

    @api.get("/api/v2/references", response_model=GlobalReferenceListResponse, tags=["References"])
    def global_references(
        q: str = Query(""),
        type: str = Query(""),
        page: int = Query(1, ge=1, le=5000),
        page_size: int = Query(30, ge=1, le=100),
    ):
        return bridge.list_global_references(q=q, ref_type=type, page=page, page_size=page_size)

    @api.get("/api/v2/references/{series_id}", response_model=GlobalReferenceDetail, tags=["References"])
    def global_reference_detail(series_id: str):
        detail = bridge.get_global_reference_detail(series_id)
        if not detail:
            raise HTTPException(status_code=404, detail="Reference series not found")
        return detail

    # --- Unified Search & Editorial Content ---

    @api.get("/api/v2/search", response_model=UnifiedSearchResponse, tags=["Search"])
    def unified_search(q: str = Query("")):
        return bridge.unified_search(q)

    @api.get("/api/v2/changelog", response_model=list[ChangelogEntry], tags=["Content"])
    def changelog():
        return CHANGELOG_ENTRIES

    @api.get("/api/v2/blog", response_model=list[BlogArticle], tags=["Content"])
    def blog_list():
        return BLOG_ARTICLES

    @api.get("/api/v2/blog/{slug}", response_model=BlogArticle, tags=["Content"])
    def blog_detail(slug: str):
        article = next((a for a in BLOG_ARTICLES if a["slug"] == slug), None)
        if not article:
            raise HTTPException(status_code=404, detail="Article not found")
        return article

    # --- Authenticated Company Research Workspace ---

    @api.get("/api/v2/workspace/session", response_model=WorkspaceSessionResponse, tags=["Workspace"])
    def workspace_session(request: Request, response: Response):
        if not bridge.workspace_enabled:
            return {"enabled": False, "authenticated": False, "csrf_token": "", "providers": []}
        user = bridge.get_workspace_user(request.cookies.get(SESSION_COOKIE))
        csrf = request.cookies.get(CSRF_COOKIE) or secrets.token_urlsafe(24)
        if not request.cookies.get(CSRF_COOKIE):
            response.set_cookie(
                CSRF_COOKIE,
                csrf,
                max_age=7 * 86400,
                httponly=False,
                samesite="lax",
                secure=cookie_secure,
                path="/",
            )
        return {
            "enabled": True,
            "authenticated": bool(user),
            "username": user["username"] if user else None,
            "default_provider": user["default_provider"] if user else None,
            "csrf_token": csrf,
            "providers": bridge.workspace_providers_info(),
        }

    @api.post("/api/v2/workspace/auth/register", response_model=AuthSuccessResponse, tags=["Workspace"])
    def workspace_register(payload: AuthRegisterRequest, response: Response):
        try:
            username, token, recovery = bridge.workspace_register(payload.username, payload.password)
        except PermissionError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from None
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from None
        csrf = _set_auth_cookies(response, token)
        return {"username": username, "recovery_code": recovery, "csrf_token": csrf}

    @api.post("/api/v2/workspace/auth/login", response_model=AuthSuccessResponse, tags=["Workspace"])
    def workspace_login(payload: AuthLoginRequest, response: Response):
        try:
            username, token = bridge.workspace_login(payload.username, payload.password)
        except PermissionError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from None
        except ValueError as exc:
            raise HTTPException(status_code=401, detail=str(exc)) from None
        csrf = _set_auth_cookies(response, token)
        return {"username": username, "csrf_token": csrf}

    @api.post("/api/v2/workspace/auth/recover", response_model=AuthSuccessResponse, tags=["Workspace"])
    def workspace_recover(payload: AuthRecoverRequest, response: Response):
        try:
            username, token, replacement = bridge.workspace_recover(
                payload.username, payload.recovery_code, payload.password
            )
        except PermissionError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from None
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from None
        csrf = _set_auth_cookies(response, token)
        return {"username": username, "recovery_code": replacement, "csrf_token": csrf}

    @api.post("/api/v2/workspace/auth/logout", tags=["Workspace"])
    def workspace_logout(request: Request, response: Response):
        _verify_csrf(request)
        bridge.workspace_logout(request.cookies.get(SESSION_COOKIE))
        response.delete_cookie(SESSION_COOKIE, path="/")
        response.delete_cookie(CSRF_COOKIE, path="/")
        return {"ok": True}

    @api.get("/api/v2/workspace/companies/search", response_model=CompanySearchResponse, tags=["Workspace"])
    def workspace_company_search(q: str = Query(""), user: dict[str, Any] = Depends(require_user)):
        try:
            return bridge.workspace_search_companies(q)
        except SECError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from None

    @api.get("/api/v2/workspace/reports", response_model=list[CompanyReportSummary], tags=["Workspace"])
    def workspace_reports(user: dict[str, Any] = Depends(require_user)):
        return bridge.workspace_list_reports(user["id"])

    @api.post("/api/v2/workspace/reports", response_model=CompanyReportSummary, tags=["Workspace"])
    def workspace_open_report(
        payload: OpenReportRequest,
        request: Request,
        user: dict[str, Any] = Depends(require_user),
    ):
        _verify_csrf(request)
        try:
            return bridge.workspace_open_report(user["id"], payload.cik)
        except PermissionError as exc:
            raise HTTPException(status_code=429, detail=str(exc)) from None
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from None
        except SECError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from None

    @api.get("/api/v2/workspace/reports/{report_id}", tags=["Workspace"])
    def workspace_get_report(report_id: str, user: dict[str, Any] = Depends(require_user)):
        data = bridge.workspace_get_report(user["id"], report_id)
        if not data:
            raise HTTPException(status_code=404, detail="Report not found")
        return data

    @api.post("/api/v2/workspace/reports/{report_id}/ask", tags=["Workspace"])
    def workspace_ask_report(
        report_id: str,
        payload: ReportAskRequest,
        request: Request,
        user: dict[str, Any] = Depends(require_user),
    ):
        _verify_csrf(request)
        try:
            return bridge.workspace_ask_report(
                user["id"],
                report_id,
                question=payload.question,
                provider=payload.provider,
                previous_message_id=payload.previous_message_id,
                consent=payload.consent,
            )
        except KeyError:
            raise HTTPException(status_code=404, detail="Report not found") from None
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from None

    @api.post("/api/v2/workspace/reports/{report_id}/calculate", tags=["Workspace"])
    def workspace_calculate_report(
        report_id: str,
        payload: ReportCalculateRequest,
        request: Request,
        user: dict[str, Any] = Depends(require_user),
    ):
        _verify_csrf(request)
        try:
            return bridge.workspace_calculate_report(
                user["id"],
                report_id,
                metric=payload.metric,
                operation=payload.operation,
                start=payload.start,
                end=payload.end,
                frequency=payload.frequency,
            )
        except KeyError:
            raise HTTPException(status_code=404, detail="Report not found") from None
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from None

    @api.get("/api/v2/workspace/reports/{report_id}/export.csv", tags=["Workspace"])
    def workspace_export_report(report_id: str, user: dict[str, Any] = Depends(require_user)):
        exported = bridge.workspace_export_report_csv(user["id"], report_id)
        if not exported:
            raise HTTPException(status_code=404, detail="Report not found")
        filename, body = exported
        return PlainTextResponse(
            body,
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )

    @api.get("/api/v2/workspace/providers", tags=["Workspace"])
    def workspace_list_providers(user: dict[str, Any] = Depends(require_user)):
        return {
            "providers": bridge.workspace_providers_info(),
            "connections": bridge.workspace_connections(user["id"]),
            "default_provider": user["default_provider"],
        }

    @api.post("/api/v2/workspace/providers", tags=["Workspace"])
    def workspace_connect_provider(
        payload: ProviderConnectRequest,
        request: Request,
        user: dict[str, Any] = Depends(require_user),
    ):
        _verify_csrf(request)
        try:
            conns = bridge.workspace_connect_provider(user["id"], payload.provider, payload.api_key, payload.consent)
            return {"connections": conns}
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from None

    @api.delete("/api/v2/workspace/providers/{provider}", tags=["Workspace"])
    def workspace_remove_provider(
        provider: str,
        request: Request,
        user: dict[str, Any] = Depends(require_user),
    ):
        _verify_csrf(request)
        conns = bridge.workspace_remove_provider(user["id"], provider)
        return {"connections": conns}

    @api.put("/api/v2/workspace/providers/default", tags=["Workspace"])
    def workspace_default_provider(
        payload: ProviderDefaultRequest,
        request: Request,
        user: dict[str, Any] = Depends(require_user),
    ):
        _verify_csrf(request)
        try:
            bridge.workspace_set_default_provider(user["id"], payload.provider)
            return {"default_provider": payload.provider}
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from None

    @api.get("/api/v2/workspace/profile", tags=["Workspace"])
    def workspace_profile(period: str = Query("month"), user: dict[str, Any] = Depends(require_user)):
        return bridge.workspace_get_profile(user["id"], period=period)

    @api.put("/api/v2/workspace/profile", tags=["Workspace"])
    def workspace_update_profile(
        payload: UsagePreferencesRequest,
        request: Request,
        user: dict[str, Any] = Depends(require_user),
    ):
        _verify_csrf(request)
        try:
            return bridge.workspace_update_profile(user["id"], payload.daily_limit, payload.paused)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from None

    return api


app = create_api_app()
