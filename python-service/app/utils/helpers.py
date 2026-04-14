from __future__ import annotations

import json
import math
import re
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd


def slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "_", value.strip().lower())
    return slug.strip("_") or "sheet"


def normalize_column_name(name: Any, seen: set[str]) -> str:
    base = slugify(str(name))
    candidate = base
    counter = 2

    while candidate in seen:
        candidate = f"{base}_{counter}"
        counter += 1

    seen.add(candidate)
    return candidate


def make_json_safe(value: Any) -> Any:
    if isinstance(value, np.integer):
        return int(value)
    if isinstance(value, (np.floating, float)):
        if math.isnan(value):
            return None
        return float(value)
    if isinstance(value, (np.bool_, bool)):
        return bool(value)
    if isinstance(value, pd.Timestamp):
        if pd.isna(value):
            return None
        return value.isoformat()
    if isinstance(value, (pd.Series, pd.Index)):
        return [make_json_safe(item) for item in value.tolist()]
    if value is pd.NA:
        return None
    if pd.isna(value):
        return None
    return value


def dataframe_to_records(df: pd.DataFrame, limit: int = 5) -> list[dict[str, Any]]:
    sample = df.head(limit).copy()

    for column in sample.columns:
        if pd.api.types.is_datetime64_any_dtype(sample[column]):
            sample[column] = sample[column].astype("string")

    records = sample.to_dict(orient="records")
    return [
        {str(key): make_json_safe(value) for key, value in row.items()}
        for row in records
    ]


def write_json(file_path: str | Path, payload: Any) -> None:
    path = Path(file_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2), encoding="utf-8")


def read_json(file_path: str | Path) -> Any:
    return json.loads(Path(file_path).read_text(encoding="utf-8"))


def metadata_path_from_cleaned(cleaned_path: str | Path) -> Path:
    path = Path(cleaned_path)
    return path.with_suffix(".meta.json")


def infer_series_type(series: pd.Series) -> str:
    if pd.api.types.is_bool_dtype(series):
        return "boolean"
    if pd.api.types.is_numeric_dtype(series):
        return "numeric"
    if pd.api.types.is_datetime64_any_dtype(series):
        return "datetime"
    if pd.api.types.is_object_dtype(series) or pd.api.types.is_string_dtype(series):
        return "categorical"
    return "unknown"


def build_schema_profile(df: pd.DataFrame) -> dict[str, Any]:
    columns: list[dict[str, Any]] = []
    numeric_columns: list[str] = []
    categorical_columns: list[str] = []
    date_columns: list[str] = []
    boolean_columns: list[str] = []

    for column in df.columns:
        series = df[column]
        inferred_type = infer_series_type(series)
        columns.append(
            {
                "name": column,
                "normalizedName": column,
                "inferredType": inferred_type,
                "nullCount": int(series.isna().sum()),
                "uniqueCount": int(series.nunique(dropna=True)),
                "sampleValues": [
                    make_json_safe(value)
                    for value in series.dropna().head(5).tolist()
                ],
            }
        )

        if inferred_type == "numeric":
            numeric_columns.append(column)
        elif inferred_type == "categorical":
            categorical_columns.append(column)
        elif inferred_type == "datetime":
            date_columns.append(column)
        elif inferred_type == "boolean":
            boolean_columns.append(column)

    return {
        "columns": columns,
        "numericColumns": numeric_columns,
        "categoricalColumns": categorical_columns,
        "dateColumns": date_columns,
        "booleanColumns": boolean_columns,
    }


def select_priority_column(
    columns: list[str], hints: list[str], exclude: list[str] | set[str] | None = None
) -> str | None:
    excluded = set(exclude or [])
    filtered_columns = [column for column in columns if column not in excluded]

    for hint in hints:
        for column in filtered_columns:
            if hint in column.lower():
                return column
    return filtered_columns[0] if filtered_columns else None


def _looks_like_identifier(column: str) -> bool:
    normalized = column.lower()
    return (
        normalized == "id"
        or normalized.endswith("_id")
        or normalized.endswith("id")
        or normalized.endswith("_key")
        or normalized.endswith("_code")
        or normalized.endswith("code")
        or normalized.endswith("index")
    )


def _business_metric_columns(columns: list[str]) -> list[str]:
    filtered = [column for column in columns if not _looks_like_identifier(column)]
    return filtered or columns


def _select_hinted_metric(
    columns: list[str], hints: list[str], exclude: list[str] | set[str] | None = None
) -> str | None:
    excluded = set(exclude or [])
    filtered_columns = [column for column in columns if column not in excluded]

    for hint in hints:
        for column in filtered_columns:
            if hint in column.lower():
                return column

    return None


def choose_primary_metric(schema_profile: dict[str, Any]) -> str | None:
    numeric_columns = _business_metric_columns(schema_profile.get("numericColumns", []))
    return select_priority_column(
        numeric_columns,
        [
            "sales",
            "revenue",
            "amount",
            "price",
            "profit",
            "salary",
            "income",
            "compensation",
            "score",
            "performance",
            "total",
            "value",
        ],
    )


def choose_primary_category(schema_profile: dict[str, Any]) -> str | None:
    return select_priority_column(
        schema_profile.get("categoricalColumns", []),
        ["customer", "product", "category", "segment", "region", "name"],
    )


def choose_primary_date(schema_profile: dict[str, Any]) -> str | None:
    return select_priority_column(
        schema_profile.get("dateColumns", []),
        ["date", "month", "year", "time"],
    )


def choose_secondary_metric(
    schema_profile: dict[str, Any], exclude: list[str] | set[str] | None = None
) -> str | None:
    numeric_columns = _business_metric_columns(schema_profile.get("numericColumns", []))
    return _select_hinted_metric(
        numeric_columns,
        ["profit", "margin", "score", "performance", "rating", "quality", "cost"],
        exclude=exclude,
    )


def choose_volume_metric(
    schema_profile: dict[str, Any], exclude: list[str] | set[str] | None = None
) -> str | None:
    numeric_columns = _business_metric_columns(schema_profile.get("numericColumns", []))
    return _select_hinted_metric(
        numeric_columns,
        ["quantity", "orders", "units", "count", "volume"],
        exclude=exclude,
    )


def choose_profit_metric(
    schema_profile: dict[str, Any], exclude: list[str] | set[str] | None = None
) -> str | None:
    numeric_columns = _business_metric_columns(schema_profile.get("numericColumns", []))
    return _select_hinted_metric(
        numeric_columns,
        ["profit", "margin", "cost"],
        exclude=exclude,
    )


def choose_geo_category(
    schema_profile: dict[str, Any], exclude: list[str] | set[str] | None = None
) -> str | None:
    return select_priority_column(
        schema_profile.get("categoricalColumns", []),
        ["region", "country", "state", "city", "market", "territory", "zone"],
        exclude=exclude,
    )


def choose_mix_category(
    schema_profile: dict[str, Any], exclude: list[str] | set[str] | None = None
) -> str | None:
    return select_priority_column(
        schema_profile.get("categoricalColumns", []),
        ["category", "segment", "channel", "department", "brand", "type"],
        exclude=exclude,
    )


def choose_entity_category(
    schema_profile: dict[str, Any], exclude: list[str] | set[str] | None = None
) -> str | None:
    return select_priority_column(
        schema_profile.get("categoricalColumns", []),
        ["customer", "client", "account", "product", "item", "sku", "name"],
        exclude=exclude,
    )


def humanize_label(value: str) -> str:
    return str(value).replace("_", " ").strip().title()
