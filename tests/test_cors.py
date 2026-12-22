"""CORS configuration from CREDITWISE_CORS_ORIGINS / CREDITWISE_CORS_ORIGIN_REGEX."""
from __future__ import annotations

import importlib

import pytest
from fastapi.testclient import TestClient

import app.main as main
from app.main import DEFAULT_CORS_ORIGINS, parse_cors_origins


@pytest.mark.parametrize("raw, expected", [
    (None, DEFAULT_CORS_ORIGINS),
    ("", DEFAULT_CORS_ORIGINS),
    ("  ,  ", DEFAULT_CORS_ORIGINS),
    ("https://creditwise.vercel.app", ["https://creditwise.vercel.app"]),
    # trailing slash / path / quotes / case are normalised to the exact Origin a browser sends
    ("https://creditwise.vercel.app/", ["https://creditwise.vercel.app"]),
    ("https://creditwise.vercel.app/app/index.html", ["https://creditwise.vercel.app"]),
    ('"https://creditwise.vercel.app"', ["https://creditwise.vercel.app"]),
    ("HTTPS://CreditWise.Vercel.App", ["https://creditwise.vercel.app"]),
    # comma, space and newline separators; duplicates removed; order kept
    ("https://a.vercel.app, https://b.example.com,https://a.vercel.app/",
     ["https://a.vercel.app", "https://b.example.com"]),
    ("https://a.vercel.app\nhttp://localhost:5173  https://b.example.com",
     ["https://a.vercel.app", "http://localhost:5173", "https://b.example.com"]),
    ("https://a.vercel.app:8443/", ["https://a.vercel.app:8443"]),
    ("*", ["*"]),
    # invalid entries are skipped; if nothing valid remains, fall back to dev defaults
    ("creditwise.vercel.app, https://ok.example.com", ["https://ok.example.com"]),
    ("ftp://x.example.com", DEFAULT_CORS_ORIGINS),
])
def test_parse_cors_origins(raw, expected):
    assert parse_cors_origins(raw) == expected


@pytest.fixture
def prod_app(monkeypatch):
    """Re-import app.main with production-style CORS env vars, then restore it."""
    monkeypatch.setenv("CREDITWISE_CORS_ORIGINS", "https://creditwise.vercel.app/, https://www.example.com")
    monkeypatch.setenv("CREDITWISE_CORS_ORIGIN_REGEX", r"^https://creditwise-[a-z0-9-]+\.vercel\.app$")
    module = importlib.reload(main)
    yield module.app
    monkeypatch.delenv("CREDITWISE_CORS_ORIGINS")
    monkeypatch.delenv("CREDITWISE_CORS_ORIGIN_REGEX")
    importlib.reload(main)


def _preflight(client: TestClient, origin: str):
    return client.options("/api/v1/predict", headers={
        "Origin": origin, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type"})


def test_production_origins_end_to_end(prod_app):
    client = TestClient(prod_app)
    for origin in ("https://creditwise.vercel.app", "https://www.example.com",
                   "https://creditwise-git-feat-x-rishi.vercel.app"):  # last one via the regex
        r = _preflight(client, origin)
        assert r.status_code == 200, origin
        assert r.headers["access-control-allow-origin"] == origin
    for origin in ("http://localhost:5173", "https://evil.vercel.app"):  # dev defaults replaced in prod
        r = _preflight(client, origin)
        assert "access-control-allow-origin" not in r.headers, origin
