"""CreditWise loan approval API.

Run:  uvicorn app.main:app --reload
Env:
  CREDITWISE_MODEL_PATH         path to model.joblib  (default: artifacts/model.joblib)
  CREDITWISE_CORS_ORIGINS       allowed origins, comma/space separated, e.g.
                                "https://creditwise.vercel.app,https://www.example.com"
                                (default: common local dev origins)
  CREDITWISE_CORS_ORIGIN_REGEX  optional regex for extra origins, e.g. Vercel preview URLs
"""
from __future__ import annotations

import logging
import os
import re
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

import joblib
import pandas as pd
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.features import CATEGORICAL_FEATURES, FEATURE_COLUMNS, NUMERIC_FEATURES, API_TO_COLUMN
from app.schemas import (ErrorResponse, HealthResponse, LoanApplication, PredictionResponse,
                         PredictionWarning)

# A child of uvicorn's logger, so INFO lines (loaded model, effective CORS origins) reach the
# server/Render logs through uvicorn's handler; a bare "creditwise" logger has no handler and
# Python would drop everything below WARNING.
logger = logging.getLogger("uvicorn.error").getChild("creditwise")

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_MODEL_PATH = ROOT / "artifacts" / "model.joblib"
DEFAULT_CORS_ORIGINS = [
    "http://localhost:5173", "http://127.0.0.1:5173",   # Vite
    "http://localhost:3000", "http://127.0.0.1:3000",   # CRA / Next
    "http://localhost:5500", "http://127.0.0.1:5500",   # VS Code Live Server
    "http://localhost:8080", "http://127.0.0.1:8080",   # python -m http.server etc.
]
API_PREFIX = "/api/v1"


class APIError(Exception):
    def __init__(self, status_code: int, code: str, message: str, fields: list[dict] | None = None):
        self.status_code, self.code, self.message, self.fields = status_code, code, message, fields or []


def error_json(status_code: int, code: str, message: str, fields: list[dict] | None = None) -> JSONResponse:
    body = {"error": {"code": code, "message": message, "fields": fields or []}}
    return JSONResponse(status_code=status_code, content=body)


def load_bundle(path: Path) -> dict[str, Any]:
    bundle = joblib.load(path)
    if not isinstance(bundle, dict) or "pipeline" not in bundle or "metadata" not in bundle:
        raise ValueError(f"{path} is not a CreditWise model bundle")
    if bundle["metadata"].get("feature_columns") != FEATURE_COLUMNS:
        raise ValueError("model was trained with different feature columns than app/features.py; retrain it")
    return bundle


@asynccontextmanager
async def lifespan(app: FastAPI):
    path = Path(os.environ.get("CREDITWISE_MODEL_PATH") or DEFAULT_MODEL_PATH)
    app.state.bundle = None
    try:
        app.state.bundle = load_bundle(path)
        logger.info("loaded model %s from %s", app.state.bundle["metadata"]["model_version"], path)
    except Exception:  # keep serving /health so the failure is visible
        logger.exception("could not load model from %s; run `python train.py` first", path)
    yield


app = FastAPI(
    title="CreditWise Loan Approval API",
    version="1.0.0",
    lifespan=lifespan,
    responses={422: {"model": ErrorResponse, "description": "Validation error"},
               500: {"model": ErrorResponse, "description": "Internal error"}},
)

def parse_cors_origins(raw: str | None) -> list[str]:
    """Parse CREDITWISE_CORS_ORIGINS into exact browser Origin values.

    Accepts entries separated by commas and/or whitespace, and normalises each one to
    ``scheme://host[:port]`` (browsers send Origin without a trailing slash or path), so
    pasting ``https://app.vercel.app/`` still matches. ``*`` allows any origin.
    Unset or blank falls back to the local dev origins.
    """
    if not raw or not raw.strip():
        return list(DEFAULT_CORS_ORIGINS)
    origins: list[str] = []
    for entry in re.split(r"[,\s]+", raw.strip()):
        entry = entry.strip().strip("'\"")
        if not entry:
            continue
        if entry == "*":
            return ["*"]
        parts = urlsplit(entry)
        if parts.scheme not in ("http", "https") or not parts.netloc:
            logger.warning("ignoring invalid CORS origin %r (expected e.g. https://app.example.com)", entry)
            continue
        origin = f"{parts.scheme.lower()}://{parts.netloc.lower()}"
        if origin not in origins:
            origins.append(origin)
    return origins or list(DEFAULT_CORS_ORIGINS)


CORS_ORIGINS = parse_cors_origins(os.environ.get("CREDITWISE_CORS_ORIGINS"))
# Optional, e.g. ^https://creditwise-[a-z0-9-]+\.vercel\.app$ to allow Vercel preview deployments.
CORS_ORIGIN_REGEX = (os.environ.get("CREDITWISE_CORS_ORIGIN_REGEX") or "").strip() or None
logger.info("CORS allowed origins: %s; regex: %s", CORS_ORIGINS, CORS_ORIGIN_REGEX)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_origin_regex=CORS_ORIGIN_REGEX,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


# ---------------------------------------------------------------- error handling
_MESSAGES = {
    "missing": "Field is required.",
    "extra_forbidden": "Unknown field.",
    "json_invalid": "Request body is not valid JSON.",
    "model_attributes_type": "Request body must be a JSON object.",
    "dict_type": "Request body must be a JSON object.",
    "int_type": "Must be a whole number.",
    "float_type": "Must be a number.",
    "finite_number": "Must be a finite number.",
}


def _field_name(loc: tuple) -> str:
    parts = [str(p) for p in loc if p != "body"]
    return ".".join(parts) if parts else "body"


_ENUM_VALUES = {f.api_name: f.values for f in CATEGORICAL_FEATURES}


def _message(err: dict, field: str) -> str:
    etype, ctx = err.get("type", ""), err.get("ctx") or {}
    if etype in _MESSAGES:
        return _MESSAGES[etype]
    if etype == "literal_error" and field in _ENUM_VALUES:
        return f"Must be one of: {', '.join(_ENUM_VALUES[field])}."
    if etype in ("greater_than_equal", "greater_than", "less_than_equal", "less_than"):
        op = {"greater_than_equal": ">=", "greater_than": ">", "less_than_equal": "<=", "less_than": "<"}[etype]
        limit = next(iter(ctx.values()), "")
        return f"Must be {op} {limit:g}." if isinstance(limit, (int, float)) else err.get("msg", "Invalid value.")
    return err.get("msg", "Invalid value.")


@app.exception_handler(RequestValidationError)
async def validation_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
    fields, seen = [], set()
    for err in exc.errors():
        name = _field_name(tuple(err.get("loc", ())))
        if name not in seen:  # one message per field
            seen.add(name)
            fields.append({"field": name, "message": _message(err, name)})
    n = len(fields)
    return error_json(422, "VALIDATION_ERROR", f"{n} field{'s are' if n != 1 else ' is'} invalid.", fields)


@app.exception_handler(StarletteHTTPException)
async def http_handler(_: Request, exc: StarletteHTTPException) -> JSONResponse:
    codes = {404: "NOT_FOUND", 405: "METHOD_NOT_ALLOWED"}
    return error_json(exc.status_code, codes.get(exc.status_code, "HTTP_ERROR"), str(exc.detail))


@app.exception_handler(APIError)
async def api_error_handler(_: Request, exc: APIError) -> JSONResponse:
    return error_json(exc.status_code, exc.code, exc.message, exc.fields)


@app.exception_handler(Exception)
async def unhandled_handler(_: Request, exc: Exception) -> JSONResponse:
    logger.exception("unhandled error", exc_info=exc)
    return error_json(500, "INTERNAL_ERROR", "Something went wrong. Please try again.")


# ---------------------------------------------------------------- routes
def _fmt(x: float) -> str:
    """Human-readable number for messages: 10000000 -> '10,000,000', 0.15 -> '0.15'."""
    return f"{int(x):,}" if float(x).is_integer() else f"{x:,.4g}"


def _bundle(request: Request) -> dict[str, Any]:
    bundle = request.app.state.bundle
    if bundle is None:
        raise APIError(503, "MODEL_NOT_LOADED", "The prediction model is not available. Please try again later.")
    return bundle


@app.get(f"{API_PREFIX}/health", response_model=HealthResponse,
         responses={503: {"model": HealthResponse}})
def health(request: Request):
    bundle = request.app.state.bundle
    if bundle is None:
        return JSONResponse(status_code=503, content={"status": "unavailable", "model_loaded": False,
                                                      "model_version": None})
    return {"status": "ok", "model_loaded": True, "model_version": bundle["metadata"]["model_version"]}


@app.get(f"{API_PREFIX}/schema")
def schema(request: Request) -> dict[str, Any]:
    """Enums and bounds for building the frontend form."""
    bundle = request.app.state.bundle
    ranges = bundle["metadata"]["training_ranges"] if bundle else {}
    return {
        "enums": {f.api_name: list(f.values) for f in CATEGORICAL_FEATURES},
        "numeric": {
            f.api_name: {
                "type": "integer" if f.py_type is int else "number",
                "min": f.minimum, "max": f.maximum, "exclusive_min": f.exclusive_minimum,
                "description": f.description, "training_range": ranges.get(f.api_name),
            } for f in NUMERIC_FEATURES
        },
    }


@app.post(f"{API_PREFIX}/predict", response_model=PredictionResponse,
          responses={503: {"model": ErrorResponse, "description": "Model not loaded"}})
def predict(application: LoanApplication, request: Request) -> PredictionResponse:  # type: ignore[valid-type]
    bundle = _bundle(request)
    meta = bundle["metadata"]
    payload = application.model_dump()

    row = pd.DataFrame([{API_TO_COLUMN[k]: v for k, v in payload.items()}], columns=FEATURE_COLUMNS)
    row[[f.column for f in NUMERIC_FEATURES]] = row[[f.column for f in NUMERIC_FEATURES]].astype(float)
    row[[f.column for f in CATEGORICAL_FEATURES]] = row[[f.column for f in CATEGORICAL_FEATURES]].astype(object)

    try:
        pipeline = bundle["pipeline"]
        positive_idx = list(pipeline.classes_).index(1)
        probability = float(pipeline.predict_proba(row)[0, positive_idx])  # plain Python float
    except Exception as exc:
        logger.exception("prediction failed")
        raise APIError(500, "PREDICTION_FAILED", "Prediction failed. Please try again.") from exc

    warnings = []
    for f in NUMERIC_FEATURES:
        rng = meta["training_ranges"][f.api_name]
        value = payload[f.api_name]
        if not rng["min"] <= value <= rng["max"]:
            warnings.append(PredictionWarning(
                field=f.api_name,
                message=f"Value {_fmt(value)} is outside the training range "
                        f"({_fmt(rng['min'])} to {_fmt(rng['max'])}); the prediction is less reliable."))

    threshold = float(meta["decision_threshold"])
    approved = bool(probability >= threshold)
    return PredictionResponse(
        approved=approved,
        decision="Approved" if approved else "Rejected",
        probability=round(probability, 4),
        threshold=threshold,
        model_version=str(meta["model_version"]),
        warnings=warnings,
    )
