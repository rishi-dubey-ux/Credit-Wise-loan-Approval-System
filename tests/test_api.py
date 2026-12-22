"""API tests. Requires a trained artifact: run `python train.py` first."""
from __future__ import annotations

import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import DEFAULT_MODEL_PATH, app

MODEL_PATH = Path(os.environ.get("CREDITWISE_MODEL_PATH") or DEFAULT_MODEL_PATH)
pytestmark = pytest.mark.skipif(not MODEL_PATH.is_file(),
                                reason=f"no model artifact at {MODEL_PATH}; run `python train.py` first")

PREDICT = "/api/v1/predict"
VITE_ORIGIN = "http://localhost:5173"

APPROVED = {
    "applicant_income": 18000, "coapplicant_income": 6000, "age": 35, "dependents": 1,
    "credit_score": 790, "existing_loans": 0, "dti_ratio": 0.15, "savings": 15000,
    "collateral_value": 40000, "loan_amount": 10000, "loan_term": 60,
    "employment_status": "Salaried", "marital_status": "Married", "loan_purpose": "Home",
    "property_area": "Urban", "education_level": "Graduate", "gender": "Male", "employer_category": "MNC",
}
REJECTED = {
    **APPROVED,
    "applicant_income": 2500, "coapplicant_income": 500, "credit_score": 560, "existing_loans": 4,
    "dti_ratio": 0.55, "savings": 200, "collateral_value": 1000, "loan_amount": 38000,
    "employment_status": "Unemployed", "employer_category": "Unemployed",
}


@pytest.fixture
def client():
    with TestClient(app) as c:  # runs lifespan -> loads the model
        yield c


def assert_error_shape(body: dict, code: str) -> None:
    assert set(body) == {"error"}
    assert set(body["error"]) == {"code", "message", "fields"}
    assert body["error"]["code"] == code
    assert isinstance(body["error"]["message"], str) and body["error"]["message"]
    for f in body["error"]["fields"]:
        assert set(f) == {"field", "message"}


def assert_prediction_shape(body: dict) -> None:
    assert set(body) == {"approved", "decision", "probability", "threshold", "model_version", "warnings"}
    assert type(body["approved"]) is bool
    assert type(body["probability"]) is float and 0.0 <= body["probability"] <= 1.0
    assert body["decision"] == ("Approved" if body["approved"] else "Rejected")
    assert body["approved"] == (body["probability"] >= body["threshold"])


# ---------------------------------------------------------------- health
def test_health(client):
    r = client.get("/api/v1/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok" and body["model_loaded"] is True and body["model_version"].startswith("lr-")


def test_schema_lists_enums(client):
    r = client.get("/api/v1/schema")
    assert r.status_code == 200
    assert r.json()["enums"]["employment_status"] == ["Contract", "Salaried", "Self-employed", "Unemployed"]


# ---------------------------------------------------------------- a) likely approved
def test_a_likely_approved(client):
    r = client.post(PREDICT, json=APPROVED)
    assert r.status_code == 200, r.text
    body = r.json()
    assert_prediction_shape(body)
    assert body["approved"] is True and body["probability"] > 0.9
    assert body["warnings"] == []


# ---------------------------------------------------------------- b) likely rejected
def test_b_likely_rejected(client):
    r = client.post(PREDICT, json=REJECTED)
    assert r.status_code == 200, r.text
    body = r.json()
    assert_prediction_shape(body)
    assert body["approved"] is False and body["probability"] < 0.1


# ---------------------------------------------------------------- c) invalid / missing fields
def test_c_missing_field(client):
    payload = {k: v for k, v in APPROVED.items() if k != "credit_score"}
    r = client.post(PREDICT, json=payload)
    assert r.status_code == 422
    body = r.json()
    assert_error_shape(body, "VALIDATION_ERROR")
    assert body["error"]["fields"] == [{"field": "credit_score", "message": "Field is required."}]
    assert body["error"]["message"] == "1 field is invalid."


def test_c_multiple_errors_reported_together(client):
    payload = {**APPROVED, "credit_score": "high", "dti_ratio": 1.5}
    del payload["age"]
    r = client.post(PREDICT, json=payload)
    assert r.status_code == 422
    fields = {f["field"]: f["message"] for f in r.json()["error"]["fields"]}
    assert fields == {"credit_score": "Must be a whole number.", "dti_ratio": "Must be <= 1.",
                      "age": "Field is required."}
    assert r.json()["error"]["message"] == "3 fields are invalid."


@pytest.mark.parametrize("override, field, message", [
    ({"applicant_income": -1}, "applicant_income", "Must be >= 0."),
    ({"credit_score": 790.5}, "credit_score", "Must be a whole number."),
    ({"credit_score": "790"}, "credit_score", "Must be a whole number."),   # strings are not coerced
    ({"age": True}, "age", "Must be a whole number."),                      # booleans are not numbers
    ({"loan_term": 0}, "loan_term", "Must be >= 1."),
    ({"gender": "male"}, "gender", "Must be one of: Female, Male."),        # case-sensitive enum
    ({"nickname": "bob"}, "nickname", "Unknown field."),                    # typo'd/extra fields rejected
    ({"savings": None}, "savings", "Must be a number."),
])
def test_c_invalid_values(client, override, field, message):
    r = client.post(PREDICT, json={**APPROVED, **override})
    assert r.status_code == 422, r.text
    assert_error_shape(r.json(), "VALIDATION_ERROR")
    assert {"field": field, "message": message} in r.json()["error"]["fields"]


def test_c_malformed_json(client):
    r = client.post(PREDICT, content=b'{"age": 35,', headers={"Content-Type": "application/json"})
    assert r.status_code == 422
    assert_error_shape(r.json(), "VALIDATION_ERROR")
    assert r.json()["error"]["fields"][0]["message"] == "Request body is not valid JSON."


def test_c_empty_and_non_object_body(client):
    for kwargs in ({}, {"json": []}):
        r = client.post(PREDICT, **kwargs)
        assert r.status_code == 422, r.text
        assert_error_shape(r.json(), "VALIDATION_ERROR")


# ---------------------------------------------------------------- d) edge cases
def test_d_zero_income_is_valid_but_flagged(client):
    r = client.post(PREDICT, json={**APPROVED, "applicant_income": 0})
    assert r.status_code == 200, r.text
    body = r.json()
    assert_prediction_shape(body)
    assert [w["field"] for w in body["warnings"]] == ["applicant_income"]


def test_d_very_large_loan(client):
    r = client.post(PREDICT, json={**APPROVED, "loan_amount": 10_000_000})
    assert r.status_code == 200, r.text
    body = r.json()
    assert_prediction_shape(body)
    assert "loan_amount" in [w["field"] for w in body["warnings"]]
    assert "outside the training range" in body["warnings"][0]["message"]


def test_d_unexpected_category_is_rejected_not_silently_mapped(client):
    r = client.post(PREDICT, json={**APPROVED, "employment_status": "Freelancer"})
    assert r.status_code == 422
    assert r.json()["error"]["fields"] == [{
        "field": "employment_status",
        "message": "Must be one of: Contract, Salaried, Self-employed, Unemployed."}]


def test_d_boundaries(client):
    assert client.post(PREDICT, json={**APPROVED, "loan_amount": 0}).status_code == 422   # must be > 0
    assert client.post(PREDICT, json={**APPROVED, "dti_ratio": 0}).status_code == 200
    assert client.post(PREDICT, json={**APPROVED, "dti_ratio": 1}).status_code == 200
    assert client.post(PREDICT, json={**APPROVED, "credit_score": 900}).status_code == 200
    assert client.post(PREDICT, json={**APPROVED, "credit_score": 901}).status_code == 422


def test_d_integer_valued_float_accepted_for_number_fields(client):
    r = client.post(PREDICT, json={**APPROVED, "applicant_income": 18000.0, "dti_ratio": 0})
    assert r.status_code == 200, r.text


def test_d_prediction_is_deterministic(client):
    first = client.post(PREDICT, json=APPROVED).json()
    assert all(client.post(PREDICT, json=APPROVED).json() == first for _ in range(3))


# ---------------------------------------------------------------- CORS
def test_cors_preflight_from_vite(client):
    r = client.options(PREDICT, headers={"Origin": VITE_ORIGIN, "Access-Control-Request-Method": "POST",
                                         "Access-Control-Request-Headers": "content-type"})
    assert r.status_code == 200
    assert r.headers["access-control-allow-origin"] == VITE_ORIGIN


def test_cors_headers_present_on_error_responses(client):
    r = client.post(PREDICT, json={}, headers={"Origin": VITE_ORIGIN})
    assert r.status_code == 422
    assert r.headers["access-control-allow-origin"] == VITE_ORIGIN  # frontend can read the error body


def test_cors_unknown_origin_not_allowed(client):
    r = client.options(PREDICT, headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"})
    assert "access-control-allow-origin" not in r.headers


# ---------------------------------------------------------------- other error paths
def test_unknown_route_and_method(client):
    r = client.get("/api/v1/nope")
    assert r.status_code == 404
    assert_error_shape(r.json(), "NOT_FOUND")
    r = client.get(PREDICT)
    assert r.status_code == 405
    assert_error_shape(r.json(), "METHOD_NOT_ALLOWED")


def test_model_failure_returns_clean_500(client, monkeypatch):
    class Broken:
        classes_ = [0, 1]

        def predict_proba(self, X):
            raise RuntimeError("boom")

    monkeypatch.setitem(client.app.state.bundle, "pipeline", Broken())
    r = client.post(PREDICT, json=APPROVED, headers={"Origin": VITE_ORIGIN})
    assert r.status_code == 500
    assert_error_shape(r.json(), "PREDICTION_FAILED")
    assert "boom" not in r.text  # internals not leaked
    assert r.headers["access-control-allow-origin"] == VITE_ORIGIN


def test_missing_model_returns_503(monkeypatch, tmp_path):
    monkeypatch.setenv("CREDITWISE_MODEL_PATH", str(tmp_path / "missing.joblib"))
    with TestClient(app) as c:
        h = c.get("/api/v1/health")
        assert h.status_code == 503
        assert h.json() == {"status": "unavailable", "model_loaded": False, "model_version": None}
        r = c.post(PREDICT, json=APPROVED)
        assert r.status_code == 503
        assert_error_shape(r.json(), "MODEL_NOT_LOADED")
