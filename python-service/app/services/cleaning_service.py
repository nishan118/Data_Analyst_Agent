from __future__ import annotations

import warnings
from typing import Any

import pandas as pd

from app.utils.helpers import build_schema_profile, normalize_column_name


def clean_dataframe(df: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, list[str]], dict[str, Any]]:
    actions: list[str] = []
    warnings: list[str] = []

    cleaned = df.copy()
    original_row_count = len(cleaned)

    cleaned = cleaned.dropna(how="all")
    removed_empty_rows = original_row_count - len(cleaned)
    if removed_empty_rows:
        actions.append(f"Removed {removed_empty_rows} fully empty rows.")

    seen: set[str] = set()
    original_columns = list(cleaned.columns)
    cleaned.columns = [normalize_column_name(column, seen) for column in cleaned.columns]
    if original_columns != list(cleaned.columns):
        actions.append("Normalized column names to snake_case.")

    object_columns = cleaned.select_dtypes(include=["object", "string"]).columns.tolist()
    for column in object_columns:
        cleaned[column] = cleaned[column].map(
            lambda value: value.strip() if isinstance(value, str) else value
        )

    if object_columns:
        actions.append("Trimmed whitespace from string columns.")

    duplicate_rows = int(cleaned.duplicated().sum())
    if duplicate_rows:
        cleaned = cleaned.drop_duplicates()
        actions.append(f"Removed {duplicate_rows} duplicate rows.")

    inferred_types = _coerce_column_types(cleaned, actions)
    _fill_missing_values(cleaned, inferred_types, actions, warnings)
    schema_profile = build_schema_profile(cleaned)

    return cleaned, {"actions": actions, "warnings": warnings}, schema_profile


def _coerce_column_types(df: pd.DataFrame, actions: list[str]) -> dict[str, str]:
    inferred_types: dict[str, str] = {}

    for column in df.columns:
        series = df[column]

        if pd.api.types.is_numeric_dtype(series):
            inferred_types[column] = "numeric"
            continue

        if pd.api.types.is_datetime64_any_dtype(series):
            inferred_types[column] = "datetime"
            continue

        non_null = series.dropna()
        if non_null.empty:
            inferred_types[column] = "categorical"
            continue

        normalized = non_null.astype(str).str.strip().str.lower()
        unique_values = set(normalized.unique().tolist())
        if unique_values and unique_values.issubset({"true", "false", "yes", "no", "0", "1"}):
            df[column] = normalized.map(
                {
                    "true": True,
                    "false": False,
                    "yes": True,
                    "no": False,
                    "1": True,
                    "0": False,
                }
            )
            inferred_types[column] = "boolean"
            actions.append(f"Converted {column} to boolean.")
            continue

        numeric_candidate = pd.to_numeric(series, errors="coerce")
        numeric_ratio = float(numeric_candidate.notna().sum()) / max(len(non_null), 1)
        if numeric_ratio >= 0.8:
            df[column] = numeric_candidate
            inferred_types[column] = "numeric"
            actions.append(f"Converted {column} to numeric.")
            continue

        with warnings.catch_warnings():
            warnings.simplefilter("ignore", UserWarning)
            datetime_candidate = pd.to_datetime(series, errors="coerce")
        datetime_ratio = float(datetime_candidate.notna().sum()) / max(len(non_null), 1)
        if datetime_ratio >= 0.8 or any(
            token in column.lower() for token in ("date", "time", "month", "year")
        ):
            df[column] = datetime_candidate
            inferred_types[column] = "datetime"
            actions.append(f"Converted {column} to datetime.")
            continue

        inferred_types[column] = "categorical"

    return inferred_types


def _fill_missing_values(
    df: pd.DataFrame,
    inferred_types: dict[str, str],
    actions: list[str],
    warnings: list[str],
) -> None:
    for column, column_type in inferred_types.items():
        missing_count = int(df[column].isna().sum())
        if not missing_count:
            continue

        if column_type == "numeric":
            series = df[column].dropna()
            if series.empty:
                warnings.append(f"Skipped numeric fill for {column} because the column is empty.")
                continue

            skew = series.skew()
            use_median = pd.notna(skew) and abs(skew) > 1
            fill_value = float(series.median()) if use_median else float(series.mean())
            df[column] = df[column].fillna(fill_value)
            method = "median" if use_median else "mean"
            actions.append(
                f"Filled {missing_count} missing numeric values in {column} using {method}."
            )
            continue

        if column_type == "categorical":
            mode = df[column].mode(dropna=True)
            fill_value = mode.iloc[0] if not mode.empty else "Unknown"
            df[column] = df[column].fillna(fill_value)
            actions.append(
                f"Filled {missing_count} missing categorical values in {column} using mode."
            )
            continue

        if column_type == "boolean":
            mode = df[column].mode(dropna=True)
            fill_value = bool(mode.iloc[0]) if not mode.empty else False
            df[column] = df[column].fillna(fill_value)
            actions.append(
                f"Filled {missing_count} missing boolean values in {column} using mode."
            )
            continue

        warnings.append(f"Kept {missing_count} missing datetime values in {column}.")
