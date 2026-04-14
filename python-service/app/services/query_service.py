from __future__ import annotations

from numbers import Real
from typing import Any

import pandas as pd

from app.services.analysis_service import load_dataframe, load_sheet_metadata
from app.utils.helpers import make_json_safe


ALLOWED_OPERATORS = {"equals", "contains", "gt", "gte", "lt", "lte"}
ALLOWED_AGGREGATIONS = {"sum", "mean", "count", "min", "max", "median"}


def execute_query(cleaned_path: str, plan: dict[str, Any]) -> dict[str, Any]:
    df = load_dataframe(cleaned_path)
    metadata = load_sheet_metadata(cleaned_path)
    schema_profile = metadata["schema_profile"]
    _validate_plan(plan, schema_profile)

    working = _apply_filters(df.copy(), plan.get("filters", []))
    result_df = _apply_projection_and_aggregation(working, plan, schema_profile)
    result_df = _apply_sort_and_limit(result_df, plan)

    response_type = plan.get("response_type", "mixed")
    chart = _build_chart_from_result(result_df, plan) if response_type in {"chart", "mixed"} else None
    table = _to_table(result_df) if response_type in {"table", "mixed"} else None
    message = _build_message(plan, result_df)

    if response_type == "text":
        table = None
        chart = None

    return {
        "answerType": "mixed" if chart and table else "chart" if chart else "table" if table else "text",
        "message": message,
        "table": table,
        "chart": chart,
        "executedPlan": plan,
    }


def _validate_plan(plan: dict[str, Any], schema_profile: dict[str, Any]) -> None:
    available_columns = set(column["name"] for column in schema_profile.get("columns", [])) | {"__rows__"}

    for filter_item in plan.get("filters", []):
        if filter_item.get("column") not in available_columns:
            raise ValueError(f"Unknown filter column: {filter_item.get('column')}")
        if filter_item.get("operator") not in ALLOWED_OPERATORS:
            raise ValueError(f"Unsupported filter operator: {filter_item.get('operator')}")

    for group_by in plan.get("group_by", []):
        if group_by not in available_columns:
            raise ValueError(f"Unknown group by column: {group_by}")

    for metric in plan.get("metrics", []):
        if metric.get("column") not in available_columns:
            raise ValueError(f"Unknown metric column: {metric.get('column')}")
        if metric.get("operation") not in ALLOWED_AGGREGATIONS:
            raise ValueError(f"Unsupported aggregation: {metric.get('operation')}")


def _apply_filters(df: pd.DataFrame, filters: list[dict[str, Any]]) -> pd.DataFrame:
    filtered = df

    for filter_item in filters:
        column = filter_item["column"]
        operator = filter_item["operator"]
        value = filter_item["value"]

        if operator == "equals":
            filtered = filtered[filtered[column] == value]
        elif operator == "contains":
            filtered = filtered[
                filtered[column].astype("string").str.contains(str(value), case=False, na=False)
            ]
        elif operator == "gt":
            filtered = filtered[filtered[column] > value]
        elif operator == "gte":
            filtered = filtered[filtered[column] >= value]
        elif operator == "lt":
            filtered = filtered[filtered[column] < value]
        elif operator == "lte":
            filtered = filtered[filtered[column] <= value]

    return filtered


def _apply_projection_and_aggregation(
    df: pd.DataFrame, plan: dict[str, Any], schema_profile: dict[str, Any]
) -> pd.DataFrame:
    metrics = plan.get("metrics", [])
    group_by = plan.get("group_by", [])
    time_bucket = plan.get("time_bucket")
    working = df.copy()
    effective_group_by = list(group_by)

    if time_bucket and effective_group_by:
        first_group = effective_group_by[0]
        if first_group in schema_profile.get("dateColumns", []):
            bucket_column = f"{first_group}_{time_bucket}"
            period_map = {
                "day": "D",
                "week": "W",
                "month": "M",
                "quarter": "Q",
                "year": "Y",
            }
            working[bucket_column] = working[first_group].dt.to_period(period_map[time_bucket]).astype(str)
            effective_group_by[0] = bucket_column

    if metrics and effective_group_by:
        grouped = working.groupby(effective_group_by, dropna=False)
        result = grouped.size().reset_index(name="__group_count__")

        for metric in metrics:
            column = metric["column"]
            operation = metric["operation"]
            alias = metric["alias"]
            if column == "__rows__" or operation == "count":
                counts = grouped.size().reset_index(name=alias)
                result = result.merge(counts, on=effective_group_by, how="left")
            else:
                aggregated = getattr(grouped[column], operation)().reset_index(name=alias)
                result = result.merge(aggregated, on=effective_group_by, how="left")

        if "__group_count__" in result.columns:
            result = result.drop(columns=["__group_count__"])
        return result

    if metrics:
        payload: dict[str, Any] = {}
        for metric in metrics:
            column = metric["column"]
            operation = metric["operation"]
            alias = metric["alias"]
            if column == "__rows__" or operation == "count":
                payload[alias] = int(len(working))
            else:
                payload[alias] = getattr(working[column], operation)()
        return pd.DataFrame([payload])

    return working.head(50)


def _apply_sort_and_limit(df: pd.DataFrame, plan: dict[str, Any]) -> pd.DataFrame:
    sorted_df = df.copy()
    for sort_item in reversed(plan.get("sort", [])):
        column = sort_item["column"]
        if column in sorted_df.columns:
            sorted_df = sorted_df.sort_values(
                by=column, ascending=sort_item.get("direction", "asc") == "asc"
            )
    limit = min(int(plan.get("limit", 20)), 100)
    return sorted_df.head(limit)


def _to_table(df: pd.DataFrame) -> dict[str, Any]:
    safe_df = df.copy()
    for column in safe_df.columns:
        if pd.api.types.is_datetime64_any_dtype(safe_df[column]):
            safe_df[column] = safe_df[column].astype("string")

    return {
        "columns": list(safe_df.columns),
        "rows": [[make_json_safe(value) for value in row] for row in safe_df.to_numpy().tolist()],
    }


def _build_chart_from_result(df: pd.DataFrame, plan: dict[str, Any]) -> dict[str, Any] | None:
    if df.empty or len(df.columns) < 2:
        return None

    chart_type = plan.get("chart_type", "bar")
    x_key = plan.get("group_by", [df.columns[0]])[0]
    if x_key not in df.columns:
        x_key = df.columns[0]

    y_candidates = [column for column in df.columns if column != x_key]
    if not y_candidates:
        return None

    y_key = y_candidates[0]
    return {
        "id": f"query_{chart_type}",
        "title": "Query Result",
        "type": chart_type,
        "xKey": x_key,
        "yKeys": [y_key],
        "categoryKey": x_key,
        "valueKey": y_key,
        "series": df.to_dict(orient="records"),
    }


def _build_message(plan: dict[str, Any], result_df: pd.DataFrame) -> str:
    if result_df.empty:
        return "No rows matched that question for the selected sheet."

    metric_columns = [metric["alias"] for metric in plan.get("metrics", []) if metric.get("alias") in result_df.columns]
    group_columns = [column for column in plan.get("group_by", []) if column in result_df.columns]
    intent = plan.get("intent")

    if intent == "summary" and metric_columns:
        row = result_df.iloc[0]
        if len(metric_columns) == 1:
            label = _humanize_label(metric_columns[0]).capitalize()
            return f"{label} is {_format_value(row[metric_columns[0]])}."

        summary_parts = [
            f"{_humanize_label(column)} is {_format_value(row[column])}" for column in metric_columns
        ]
        return f"Summary for this sheet: {'; '.join(summary_parts)}."

    if intent == "ranking" and group_columns and metric_columns:
        dimension_column = group_columns[0]
        metric_column = _pick_primary_metric_column(result_df, metric_columns, plan)
        leader = result_df.iloc[0]
        return (
            f"Showing the top {len(result_df)} results by {_humanize_label(metric_column)}, "
            f"grouped by {_humanize_label(dimension_column)}. "
            f"{_format_value(leader[dimension_column])} leads with {_format_value(leader[metric_column])}."
        )

    if intent == "trend" and metric_columns:
        x_column = group_columns[0] if group_columns else result_df.columns[0]
        metric_column = _pick_primary_metric_column(result_df, metric_columns, plan)
        return f"Showing {_humanize_label(metric_column)} over {_humanize_label(x_column)}."

    if group_columns and metric_columns:
        metric_column = _pick_primary_metric_column(result_df, metric_columns, plan)
        return (
            f"Returned {len(result_df)} grouped result row(s) for "
            f"{_humanize_label(metric_column)} by {_humanize_label(group_columns[0])}."
        )

    if metric_columns:
        row = result_df.iloc[0]
        metric_column = _pick_primary_metric_column(result_df, metric_columns, plan)
        label = _humanize_label(metric_column).capitalize()
        return f"{label} is {_format_value(row[metric_column])}."

    return f"Returned {len(result_df)} result row(s) for your question."


def _pick_primary_metric_column(
    result_df: pd.DataFrame, metric_columns: list[str], plan: dict[str, Any]
) -> str:
    for sort_item in plan.get("sort", []):
        column = sort_item.get("column")
        if column in result_df.columns and column in metric_columns:
            return column

    return metric_columns[0]


def _humanize_label(value: str) -> str:
    return value.replace("_", " ").strip()


def _format_value(value: Any) -> str:
    if pd.isna(value):
        return "no value"

    if isinstance(value, pd.Timestamp):
        return value.isoformat()

    if isinstance(value, Real) and not isinstance(value, bool):
        numeric_value = float(value)
        if numeric_value.is_integer():
            return f"{int(numeric_value):,}"
        return f"{numeric_value:,.2f}"

    return str(value)
