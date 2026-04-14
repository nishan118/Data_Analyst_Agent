from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class CleanDataRequest(BaseModel):
    dataset_id: str
    file_path: str
    output_dir: str


class SheetRequest(BaseModel):
    dataset_id: str
    cleaned_path: str
    sheet_name: str


class MetricSpec(BaseModel):
    column: str
    operation: Literal["sum", "mean", "count", "min", "max", "median"]
    alias: str


class FilterSpec(BaseModel):
    column: str
    operator: Literal["equals", "contains", "gt", "gte", "lt", "lte"]
    value: str | int | float | bool


class SortSpec(BaseModel):
    column: str
    direction: Literal["asc", "desc"]


class QueryPlan(BaseModel):
    intent: Literal["aggregation", "filter", "summary", "ranking", "trend"]
    dataset_id: str
    sheet: str
    filters: list[FilterSpec] = Field(default_factory=list)
    group_by: list[str] = Field(default_factory=list)
    metrics: list[MetricSpec] = Field(default_factory=list)
    sort: list[SortSpec] = Field(default_factory=list)
    limit: int = 20
    time_bucket: Literal["day", "week", "month", "quarter", "year"] | None = None
    response_type: Literal["text", "table", "chart", "mixed"] = "mixed"
    chart_type: Literal["bar", "line", "scatter"] | None = None
    explanation: str | None = None


class QueryDataRequest(SheetRequest):
    plan: QueryPlan
