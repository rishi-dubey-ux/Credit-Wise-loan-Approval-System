"""Single source of truth for the model's inputs.

Both ``train.py`` and the API import from here, so the column order, dtypes and
allowed category values used at training time are exactly the ones validated
and fed to the model at inference time.
"""
from __future__ import annotations

from dataclasses import dataclass

TARGET_COLUMN = "Loan_Approved"
POSITIVE_LABEL = "Yes"
NEGATIVE_LABEL = "No"
ID_COLUMN = "Applicant_ID"  # identifier only; never a model input

RANDOM_SEED = 42
TEST_SIZE = 0.2
DECISION_THRESHOLD = 0.5


@dataclass(frozen=True)
class NumericFeature:
    api_name: str       # field name in the JSON request
    column: str         # column name in the CSV / DataFrame given to the pipeline
    py_type: type       # int or float
    minimum: float      # hard validation bound (inclusive) enforced by the API
    maximum: float      # hard validation bound (inclusive) enforced by the API
    description: str
    exclusive_minimum: bool = False


@dataclass(frozen=True)
class CategoricalFeature:
    api_name: str
    column: str
    values: tuple[str, ...]
    description: str


# Hard bounds are about what is physically/legally plausible, not the training
# range. Values that are valid but outside the training range are accepted and
# reported back as warnings (see app.main).
NUMERIC_FEATURES: tuple[NumericFeature, ...] = (
    NumericFeature("applicant_income", "Applicant_Income", float, 0, 1e9, "Applicant income (same units as the training data)."),
    NumericFeature("coapplicant_income", "Coapplicant_Income", float, 0, 1e9, "Co-applicant income (0 if none)."),
    NumericFeature("age", "Age", int, 18, 100, "Applicant age in years."),
    NumericFeature("dependents", "Dependents", int, 0, 20, "Number of dependents."),
    NumericFeature("credit_score", "Credit_Score", int, 300, 900, "Credit score."),
    NumericFeature("existing_loans", "Existing_Loans", int, 0, 50, "Number of loans currently held."),
    NumericFeature("dti_ratio", "DTI_Ratio", float, 0, 1, "Debt-to-income ratio as a fraction (0.35 = 35%)."),
    NumericFeature("savings", "Savings", float, 0, 1e10, "Total savings."),
    NumericFeature("collateral_value", "Collateral_Value", float, 0, 1e10, "Value of collateral offered (0 if none)."),
    NumericFeature("loan_amount", "Loan_Amount", float, 0, 1e10, "Requested loan amount.", exclusive_minimum=True),
    NumericFeature("loan_term", "Loan_Term", int, 1, 480, "Loan term in months."),
)

CATEGORICAL_FEATURES: tuple[CategoricalFeature, ...] = (
    CategoricalFeature("employment_status", "Employment_Status",
                       ("Contract", "Salaried", "Self-employed", "Unemployed"), "Employment status."),
    CategoricalFeature("marital_status", "Marital_Status", ("Married", "Single"), "Marital status."),
    CategoricalFeature("loan_purpose", "Loan_Purpose",
                       ("Business", "Car", "Education", "Home", "Personal"), "Purpose of the loan."),
    CategoricalFeature("property_area", "Property_Area", ("Rural", "Semiurban", "Urban"), "Property location type."),
    CategoricalFeature("education_level", "Education_Level", ("Graduate", "Not Graduate"), "Highest education level."),
    CategoricalFeature("gender", "Gender", ("Female", "Male"), "Applicant gender."),
    CategoricalFeature("employer_category", "Employer_Category",
                       ("Business", "Government", "MNC", "Private", "Unemployed"), "Employer category."),
)

NUMERIC_COLUMNS: list[str] = [f.column for f in NUMERIC_FEATURES]
CATEGORICAL_COLUMNS: list[str] = [f.column for f in CATEGORICAL_FEATURES]
# Exact column order of the DataFrame handed to the pipeline.
FEATURE_COLUMNS: list[str] = NUMERIC_COLUMNS + CATEGORICAL_COLUMNS
API_TO_COLUMN: dict[str, str] = {f.api_name: f.column for f in (*NUMERIC_FEATURES, *CATEGORICAL_FEATURES)}
