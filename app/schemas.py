"""Request/response models. The request model is generated from app.features so
validation can never drift from what the model was trained on."""
from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, create_model

from app.features import CATEGORICAL_FEATURES, NUMERIC_FEATURES

EXAMPLE_APPLICATION: dict[str, Any] = {
    "applicant_income": 18000, "coapplicant_income": 6000, "age": 35, "dependents": 1,
    "credit_score": 790, "existing_loans": 0, "dti_ratio": 0.15, "savings": 15000,
    "collateral_value": 40000, "loan_amount": 10000, "loan_term": 60,
    "employment_status": "Salaried", "marital_status": "Married", "loan_purpose": "Home",
    "property_area": "Urban", "education_level": "Graduate", "gender": "Male", "employer_category": "MNC",
}


def _numeric_field(f) -> tuple[type, Any]:
    lower = {"gt": f.minimum} if f.exclusive_minimum else {"ge": f.minimum}
    # strict=True: reject strings ("790"), booleans and, for ints, fractional numbers.
    return f.py_type, Field(..., strict=True, le=f.maximum, description=f.description, **lower)


def _categorical_field(f) -> tuple[type, Any]:
    return Literal[f.values], Field(..., description=f"{f.description} One of: {', '.join(f.values)}.")


LoanApplication = create_model(
    "LoanApplication",
    __config__=ConfigDict(extra="forbid", allow_inf_nan=False,
                          json_schema_extra={"examples": [EXAMPLE_APPLICATION]}),
    __doc__="A loan application. All fields are required; unknown fields are rejected.",
    **{f.api_name: _numeric_field(f) for f in NUMERIC_FEATURES},
    **{f.api_name: _categorical_field(f) for f in CATEGORICAL_FEATURES},
)


class PredictionWarning(BaseModel):
    field: str
    message: str


class PredictionResponse(BaseModel):
    approved: bool
    decision: Literal["Approved", "Rejected"]
    probability: float = Field(ge=0, le=1, description="Model probability that the loan is approved (4 d.p.).")
    threshold: float = Field(description="Probability at or above which the loan is approved.")
    model_version: str
    warnings: list[PredictionWarning] = Field(
        description="Non-fatal notes, e.g. inputs outside the range seen in training (less reliable prediction).")


class HealthResponse(BaseModel):
    status: Literal["ok", "unavailable"]
    model_loaded: bool
    model_version: str | None


class FieldError(BaseModel):
    field: str
    message: str


class ErrorBody(BaseModel):
    code: str
    message: str
    fields: list[FieldError] = []


class ErrorResponse(BaseModel):
    error: ErrorBody
