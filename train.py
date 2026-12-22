"""Train the CreditWise loan-approval model and save a single deployable artifact.

Fixes relative to the exploratory notebook:
  * rows with no Loan_Approved label are dropped (the notebook imputed them as "No")
  * Applicant_ID is excluded from the inputs (the notebook's drop was never assigned)
  * imputation, scaling and encoding live inside one sklearn Pipeline fit on the
    training split only (no test-set leakage, no train/serve skew)
  * unseen categories raise instead of silently mapping to a baseline category

Usage:
    CREDITWISE_DATA_PATH=/path/to/loan_approval_data.csv python train.py
    python train.py            # falls back to data/train.csv
    python train.py --out-dir artifacts

Outputs (in --out-dir):
    model.joblib   {"pipeline": Pipeline, "metadata": {...}}
    metrics.json   evaluation metrics on the held-out split
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import platform
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (accuracy_score, confusion_matrix, f1_score, precision_score,
                             recall_score, roc_auc_score)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from app.features import (CATEGORICAL_FEATURES, CATEGORICAL_COLUMNS, DECISION_THRESHOLD, FEATURE_COLUMNS,
                          ID_COLUMN, NEGATIVE_LABEL, NUMERIC_COLUMNS, NUMERIC_FEATURES, POSITIVE_LABEL,
                          RANDOM_SEED, TARGET_COLUMN, TEST_SIZE)

ROOT = Path(__file__).resolve().parent
DEFAULT_DATA_PATH = ROOT / "data" / "train.csv"
DEFAULT_OUT_DIR = ROOT / "artifacts"


def resolve_data_path() -> Path:
    env = os.environ.get("CREDITWISE_DATA_PATH")
    path = Path(env) if env else DEFAULT_DATA_PATH
    if not path.is_file():
        source = "CREDITWISE_DATA_PATH" if env else "default path (CREDITWISE_DATA_PATH is not set)"
        sys.exit(f"error: training data not found at {path} [{source}]. "
                 f"Set CREDITWISE_DATA_PATH or place the CSV at {DEFAULT_DATA_PATH}.")
    return path


def load_and_validate(path: Path) -> tuple[pd.DataFrame, pd.Series, dict]:
    df = pd.read_csv(path)
    missing = [c for c in [*FEATURE_COLUMNS, TARGET_COLUMN] if c not in df.columns]
    if missing:
        sys.exit(f"error: training data is missing required columns: {missing}")

    for feat in CATEGORICAL_FEATURES:
        unexpected = sorted(set(df[feat.column].dropna().unique()) - set(feat.values))
        if unexpected:
            sys.exit(f"error: column {feat.column} has values {unexpected} not in app/features.py "
                     f"allowed list {list(feat.values)}; update the API contract before training.")
    labels = set(df[TARGET_COLUMN].dropna().unique())
    if not labels <= {POSITIVE_LABEL, NEGATIVE_LABEL}:
        sys.exit(f"error: unexpected target labels {sorted(labels - {POSITIVE_LABEL, NEGATIVE_LABEL})}")

    report = {"rows_in_file": int(len(df)),
              "rows_dropped_missing_target": int(df[TARGET_COLUMN].isna().sum())}
    df = df.dropna(subset=[TARGET_COLUMN])
    y = (df[TARGET_COLUMN] == POSITIVE_LABEL).astype(int)
    X = df[FEATURE_COLUMNS].copy()  # also drops ID_COLUMN and enforces column order
    for col in NUMERIC_COLUMNS:
        X[col] = X[col].astype(float)
    for col in CATEGORICAL_COLUMNS:
        X[col] = X[col].astype(object)  # uniform dtype across pandas 2.x / 3.x
    report["rows_used"] = int(len(X))
    report["excluded_columns"] = [ID_COLUMN]
    return X, y, report


def build_pipeline() -> Pipeline:
    numeric = Pipeline([
        ("impute", SimpleImputer(strategy="median")),
        ("scale", StandardScaler()),
    ])
    categorical = Pipeline([
        ("impute", SimpleImputer(strategy="most_frequent")),
        ("onehot", OneHotEncoder(categories=[list(f.values) for f in CATEGORICAL_FEATURES],
                                 handle_unknown="error", sparse_output=False)),
    ])
    pre = ColumnTransformer([
        ("num", numeric, NUMERIC_COLUMNS),
        ("cat", categorical, CATEGORICAL_COLUMNS),
    ], remainder="drop")
    return Pipeline([
        ("preprocess", pre),
        ("model", LogisticRegression(max_iter=1000, random_state=RANDOM_SEED)),
    ])


def evaluate(pipe: Pipeline, X: pd.DataFrame, y: pd.Series) -> dict:
    proba = pipe.predict_proba(X)[:, 1]
    pred = (proba >= DECISION_THRESHOLD).astype(int)
    tn, fp, fn, tp = confusion_matrix(y, pred, labels=[0, 1]).ravel()
    return {
        "accuracy": round(float(accuracy_score(y, pred)), 4),
        "precision": round(float(precision_score(y, pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y, pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y, pred, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y, proba)), 4),
        "confusion_matrix": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
    }


def print_inference_contract(training_ranges: dict) -> None:
    print("\nFeatures expected at inference (JSON field -> pipeline column, in pipeline order):")
    print(f"  {'json field':20s} {'column':20s} {'type':6s} {'accepted':24s} training range / values")
    for f in NUMERIC_FEATURES:
        lo, hi = training_ranges[f.api_name]["min"], training_ranges[f.api_name]["max"]
        bound = f"{'>' if f.exclusive_minimum else '>='}{f.minimum:g}, <={f.maximum:g}"
        print(f"  {f.api_name:20s} {f.column:20s} {f.py_type.__name__:6s} {bound:24s} {lo:g} .. {hi:g}")
    for f in CATEGORICAL_FEATURES:
        print(f"  {f.api_name:20s} {f.column:20s} {'str':6s} {'enum':24s} {', '.join(f.values)}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)
    args = parser.parse_args()

    data_path = resolve_data_path()
    data_sha256 = hashlib.sha256(data_path.read_bytes()).hexdigest()
    X, y, data_report = load_and_validate(data_path)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=TEST_SIZE, random_state=RANDOM_SEED, stratify=y)

    pipe = build_pipeline()
    pipe.fit(X_train, y_train)

    training_ranges = {
        f.api_name: {"min": float(X_train[f.column].min()), "max": float(X_train[f.column].max())}
        for f in NUMERIC_FEATURES
    }
    model_version = f"lr-{data_sha256[:8]}-s{RANDOM_SEED}"
    metrics = {
        "model_version": model_version,
        "model": "LogisticRegression",
        "decision_threshold": DECISION_THRESHOLD,
        "random_seed": RANDOM_SEED,
        "test_size": TEST_SIZE,
        "data_sha256": data_sha256,
        "data": {**data_report, "n_train": int(len(X_train)), "n_test": int(len(X_test)),
                 "positive_rate_train": round(float(y_train.mean()), 4)},
        "test": evaluate(pipe, X_test, y_test),
        "train": evaluate(pipe, X_train, y_train),
        "versions": {"python": platform.python_version(), "sklearn": sklearn.__version__,
                     "pandas": pd.__version__, "numpy": np.__version__},
    }
    metadata = {
        "model_version": model_version,
        "decision_threshold": DECISION_THRESHOLD,
        "feature_columns": FEATURE_COLUMNS,
        "training_ranges": training_ranges,
        "positive_label": POSITIVE_LABEL,
        "sklearn_version": sklearn.__version__,
        "data_sha256": data_sha256,
    }

    args.out_dir.mkdir(parents=True, exist_ok=True)
    model_path = args.out_dir / "model.joblib"
    joblib.dump({"pipeline": pipe, "metadata": metadata}, model_path)
    (args.out_dir / "metrics.json").write_text(json.dumps(metrics, indent=2) + "\n", encoding="utf-8")

    print(f"data:          {data_path} (sha256 {data_sha256[:12]}...)")
    print(f"rows:          {data_report['rows_in_file']} in file, "
          f"{data_report['rows_dropped_missing_target']} dropped (no label), "
          f"{len(X_train)} train / {len(X_test)} test")
    print(f"model_version: {model_version}")
    print(f"test metrics:  {json.dumps(metrics['test'])}")
    print(f"saved:         {model_path}  and  {args.out_dir / 'metrics.json'}")
    print_inference_contract(training_ranges)


if __name__ == "__main__":
    main()
