"""End-to-end verification tests for BenchmarkWatcher FastAPI v2."""
from pathlib import Path
from fastapi.testclient import TestClient
import pytest

from apps.api.dev_fixture import create_fixture_api


@pytest.fixture()
def client(tmp_path: Path):
    api = create_fixture_api(tmp_path)
    with TestClient(api) as test_client:
        yield test_client


def test_health_and_openapi(client: TestClient):
    res = client.get("/api/v2/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["api_version"] == "2.0"
    assert body["workspace_enabled"] is True

    schema = client.get("/api/v2/openapi.json")
    assert schema.status_code == 200
    assert schema.json()["openapi"].startswith("3.")
    assert "/api/v2/commodities" in schema.json()["paths"]


def test_overview_and_commodities(client: TestClient):
    ov = client.get("/api/v2/overview")
    assert ov.status_code == 200
    data = ov.json()
    assert data["coverage"]["status"] == "available"
    assert data["coverage"]["commodity_count"] >= 15
    assert len(data["featured"]) >= 3

    listed = client.get("/api/v2/commodities?range=1Y")
    assert listed.status_code == 200
    payload = listed.json()
    assert payload["meta"]["count"] >= 15
    assert payload["meta"]["summary"]["total"] == payload["meta"]["count"]
    assert len(payload["data"][0]["sparkline"]) > 5

    detail = client.get("/api/v2/commodities/gold")
    assert detail.status_code == 200
    gold = detail.json()["data"]
    assert gold["id"] == "gold"
    assert len(gold["history"]) > 100
    assert len(gold["distribution"]) > 0
    assert gold["derived_stats"]["observation_count"] == len(gold["history"])

    csv_res = client.get("/api/v2/commodities/gold/export.csv")
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]
    assert "date,price,currency,unit" in csv_res.text

    missing = client.get("/api/v2/commodities/does-not-exist")
    assert missing.status_code == 404


def test_library_sources_references_and_search(client: TestClient):
    lib = client.get("/api/v2/library/series?q=United")
    assert lib.status_code == 200
    body = lib.json()
    assert body["pagination"]["total"] >= 1
    first_id = body["records"][0]["id"]

    det = client.get(f"/api/v2/library/series/{first_id}")
    assert det.status_code == 200
    assert len(det.json()["history"]) >= 3

    csv_res = client.get(f"/api/v2/library/series/{first_id}/export.csv")
    assert csv_res.status_code == 200
    assert "period,value,unit" in csv_res.text

    companies = client.get("/api/v2/library/series?company=true")
    assert companies.status_code == 200
    assert companies.json()["grouped"] is True
    assert companies.json()["pagination"]["total"] >= 2

    sources = client.get("/api/v2/sources")
    assert sources.status_code == 200
    assert sources.json()["total_publishers"] >= 10
    assert len(sources.json()["saved_datasets"]) >= 3

    refs = client.get("/api/v2/references")
    assert refs.status_code == 200
    assert refs.json()["available"] >= 1
    ref_id = refs.json()["records"][0]["id"]
    ref_det = client.get(f"/api/v2/references/{ref_id}")
    assert ref_det.status_code == 200
    assert len(ref_det.json()["history"]) >= 1

    search = client.get("/api/v2/search?q=gold")
    assert search.status_code == 200
    assert any(item["kind"] == "commodity" and item["href"] == "/commodity/gold" for item in search.json()["results"])

    cl = client.get("/api/v2/changelog")
    assert cl.status_code == 200 and len(cl.json()) >= 5
    blog = client.get("/api/v2/blog")
    assert blog.status_code == 200 and len(blog.json()) >= 5


def test_workspace_auth_and_company_research_flow(client: TestClient):
    unauth = client.get("/api/v2/workspace/reports")
    assert unauth.status_code == 401

    reg = client.post(
        "/api/v2/workspace/auth/register",
        json={"username": "analyst_one", "password": "correct-horse-battery-staple"},
    )
    assert reg.status_code == 200
    reg_body = reg.json()
    assert reg_body["username"] == "analyst_one"
    assert reg_body["recovery_code"]
    csrf = reg_body["csrf_token"]
    headers = {"X-CSRF-Token": csrf}

    sess = client.get("/api/v2/workspace/session")
    assert sess.status_code == 200
    assert sess.json()["authenticated"] is True
    assert "no-store" in sess.headers["cache-control"]

    search = client.get("/api/v2/workspace/companies/search?q=AAPL")
    assert search.status_code == 200
    assert len(search.json()["companies"]) >= 1

    # CSRF must be enforced on mutations
    no_csrf = client.post("/api/v2/workspace/reports", json={"cik": "0000000001"})
    assert no_csrf.status_code == 403

    opened = client.post("/api/v2/workspace/reports", json={"cik": "0000000001"}, headers=headers)
    assert opened.status_code == 200
    report_id = opened.json()["id"]

    report = client.get(f"/api/v2/workspace/reports/{report_id}")
    assert report.status_code == 200
    assert report.json()["report"]["cik"] == "0000000001"
    assert len(report.json()["highlights"]) >= 1

    ask = client.post(
        f"/api/v2/workspace/reports/{report_id}/ask",
        json={"question": "Show revenue across available annual periods", "provider": "local"},
        headers=headers,
    )
    assert ask.status_code == 200
    assert ask.json()["provider"] == "local"

    calc = client.post(
        f"/api/v2/workspace/reports/{report_id}/calculate",
        json={"metric": "revenue", "operation": "series", "frequency": "annual"},
        headers=headers,
    )
    assert calc.status_code == 200
    assert "result" in calc.json()

    exp = client.get(f"/api/v2/workspace/reports/{report_id}/export.csv")
    assert exp.status_code == 200
    assert "Company,Metric,Fiscal period" in exp.text

    profile = client.put(
        "/api/v2/workspace/profile",
        json={"daily_limit": 15, "paused": False},
        headers=headers,
    )
    assert profile.status_code == 200
    assert profile.json()["limits"]["daily_limit"] == 15

    logout = client.post("/api/v2/workspace/auth/logout", headers=headers)
    assert logout.status_code == 200
    assert client.get("/api/v2/workspace/reports").status_code == 401
