from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

from app.services.analysis_service import load_dataframe, load_sheet_metadata
from app.utils.helpers import (
    choose_entity_category,
    choose_geo_category,
    choose_mix_category,
    choose_primary_category,
    choose_primary_date,
    choose_primary_metric,
    choose_profit_metric,
    choose_secondary_metric,
    choose_volume_metric,
    humanize_label,
    make_json_safe,
)


def generate_chart_configs(cleaned_path: str) -> list[dict[str, Any]]:
    df = load_dataframe(cleaned_path)
    metadata = load_sheet_metadata(cleaned_path)
    schema_profile = metadata["schema_profile"]

    primary_metric = choose_primary_metric(schema_profile)
    profit_metric = choose_profit_metric(
        schema_profile, exclude=[primary_metric] if primary_metric else None
    )
    secondary_metric = choose_secondary_metric(
        schema_profile,
        exclude=[value for value in [primary_metric, profit_metric] if value],
    )
    volume_metric = choose_volume_metric(
        schema_profile,
        exclude=[value for value in [primary_metric, profit_metric, secondary_metric] if value],
    )
    primary_date = choose_primary_date(schema_profile)
    geo_category = choose_geo_category(schema_profile)
    mix_category = choose_mix_category(
        schema_profile, exclude=[geo_category] if geo_category else None
    )
    entity_category = choose_entity_category(
        schema_profile,
        exclude=[value for value in [geo_category, mix_category] if value],
    )
    fallback_category = choose_primary_category(schema_profile)
    operating_category = geo_category or mix_category or fallback_category or entity_category
    concentration_category = entity_category or mix_category or operating_category
    comparison_metric = profit_metric or secondary_metric or volume_metric
    label_column = entity_category or operating_category or primary_date

    candidates: list[tuple[str, dict[str, Any] | None]] = [
        (
            "trend",
            _build_time_series_chart(
                df,
                primary_date,
                primary_metric,
                chart_id=f"{primary_metric}_trend" if primary_metric else "trend_primary",
                title=f"{humanize_label(primary_metric)} Trend" if primary_metric else "Trend",
                lens="Growth",
                description=f"How {humanize_label(primary_metric).lower()} is moving over time." if primary_metric else "",
                business_question="Is performance improving or slowing down over time?",
                chart_type="line",
            ),
        ),
        (
            "profitability",
            _build_margin_chart(
                df,
                operating_category,
                primary_metric,
                profit_metric,
                chart_id="margin_by_dimension",
                title=f"Margin by {humanize_label(operating_category)}"
                if operating_category and primary_metric and profit_metric
                else "",
                lens="Profitability",
                description="Highlight where the business converts revenue into profit most efficiently.",
                business_question="Where are we making or losing money most efficiently?",
            ),
        ),
        (
            "geography",
            _build_dual_metric_chart(
                df,
                geo_category,
                primary_metric,
                profit_metric,
                chart_id="geo_dual_performance",
                title=f"{humanize_label(primary_metric)} and {humanize_label(profit_metric)} by {humanize_label(geo_category)}"
                if geo_category and primary_metric and profit_metric
                else "",
                lens="Geography",
                description="Compare geographic performance on both scale and profitability.",
                business_question="Which regions are delivering both revenue and profit?",
            ),
        ),
        (
            "mix",
            _build_grouped_metric_chart(
                df,
                mix_category,
                primary_metric,
                chart_id="mix_metric",
                title=f"{humanize_label(primary_metric)} by {humanize_label(mix_category)}"
                if mix_category and primary_metric
                else "",
                lens="Mix",
                description="See which categories or segments drive the most business value.",
                business_question="Which mix categories are carrying performance?",
            ),
        ),
        (
            "entities",
            _build_grouped_metric_chart(
                df,
                entity_category,
                primary_metric,
                chart_id="entity_metric",
                title=f"Top {humanize_label(entity_category)} by {humanize_label(primary_metric)}"
                if entity_category and primary_metric
                else "",
                lens="Customers" if entity_category and "customer" in entity_category.lower() else "Accounts",
                description="Rank the strongest entities to understand concentration and momentum.",
                business_question="Who are the biggest contributors right now?",
            ),
        ),
        (
            "concentration",
            _build_share_chart(
                df,
                concentration_category,
                primary_metric,
                chart_id="concentration_share",
                title=f"Share of {humanize_label(primary_metric)} by {humanize_label(concentration_category)}"
                if concentration_category and primary_metric
                else "",
                lens="Concentration",
                description="Measure how dependent the business is on a few categories or accounts.",
                business_question="Is performance diversified or overly concentrated?",
            ),
        ),
        (
            "efficiency",
            _build_average_metric_chart(
                df,
                operating_category,
                primary_metric,
                chart_id="avg_metric_by_dimension",
                title=f"Average {humanize_label(primary_metric)} by {humanize_label(operating_category)}"
                if operating_category and primary_metric
                else "",
                lens="Efficiency",
                description="Compare average deal size or ticket value across key business slices.",
                business_question="Which segment produces the strongest average value?",
            ),
        ),
        (
            "secondary_trend",
            _build_time_series_chart(
                df,
                primary_date,
                comparison_metric,
                chart_id="secondary_trend",
                title=(
                    f"{humanize_label(profit_metric)} Trend"
                    if profit_metric
                    else f"{humanize_label(secondary_metric)} Trend"
                    if secondary_metric
                    else f"{humanize_label(volume_metric)} Trend"
                    if volume_metric
                    else "Trend"
                ),
                lens="Profitability" if profit_metric else "Performance" if secondary_metric else "Operations",
                description=(
                    f"Track {humanize_label(profit_metric).lower()} alongside topline performance."
                    if profit_metric
                    else f"Track {humanize_label(secondary_metric).lower()} alongside the primary metric."
                    if secondary_metric
                    else f"Watch operational volume through {humanize_label(volume_metric).lower()}."
                    if volume_metric
                    else ""
                ),
                business_question=(
                    "Is profit keeping pace with growth?"
                    if profit_metric
                    else "Is the supporting performance metric improving over time?"
                    if secondary_metric
                    else "Is operational activity scaling consistently?"
                ),
                chart_type="area",
            ),
        ),
        (
            "correlation",
            _build_scatter_chart(
                df,
                primary_metric,
                comparison_metric,
                chart_id="metric_correlation",
                title=f"{humanize_label(primary_metric)} vs {humanize_label(comparison_metric)}"
                if primary_metric and comparison_metric
                else "",
                lens="Profitability" if profit_metric else "Performance",
                description=(
                    "Spot whether bigger deals are translating into stronger profit outcomes."
                    if profit_metric
                    else "Compare the primary metric with the strongest supporting measure in the sheet."
                ),
                business_question=(
                    "Do larger transactions also produce better profit?"
                    if profit_metric
                    else "How is the primary metric related to the supporting metric?"
                ),
            ),
        ),
        (
            "operations",
            _build_grouped_metric_chart(
                df,
                operating_category,
                volume_metric,
                chart_id="volume_by_dimension",
                title=f"{humanize_label(volume_metric)} by {humanize_label(operating_category)}"
                if operating_category and volume_metric
                else "",
                lens="Operations",
                description="Track operational load alongside commercial performance.",
                business_question="Where is volume concentrated operationally?",
            ),
        ),
        (
            "coverage",
            _build_category_count_chart(
                df,
                operating_category,
                chart_id="records_by_dimension",
                title=f"Record Count by {humanize_label(operating_category)}" if operating_category else "",
                lens="Coverage",
                description="Show how broad each business slice is before evaluating quality.",
                business_question="Which areas have the most activity or coverage?",
            ),
        ),
        (
            "average_trend",
            _build_average_time_series_chart(
                df,
                primary_date,
                primary_metric,
                chart_id="primary_average_trend",
                title=f"Average {humanize_label(primary_metric)} by Period"
                if primary_metric
                else "",
                lens="Efficiency",
                description="Track whether average value per period is improving or weakening.",
                business_question="Is the typical value per period getting stronger or weaker?",
            ),
        ),
        (
            "activity_trend",
            _build_record_count_trend_chart(
                df,
                primary_date,
                chart_id="record_count_trend",
                title="Record Count Trend",
                lens="Coverage",
                description="Track whether dataset activity volume is expanding or contracting over time.",
                business_question="Is activity volume rising or falling over time?",
            ),
        ),
        (
            "leaders",
            _build_ranked_records_chart(
                df,
                label_column,
                primary_metric,
                chart_id="top_primary_records",
                title=f"Top Records by {humanize_label(primary_metric)}"
                if primary_metric
                else "",
                lens="Leaders",
                description="Surface the strongest individual records behind the headline totals.",
                business_question="Which individual records stand out most?",
                ascending=False,
            ),
        ),
        (
            "distribution",
            _build_histogram(
                df,
                primary_metric,
                chart_id="primary_distribution",
                lens="Distribution",
                description="Understand spread and skew in the primary business metric.",
                business_question="How widely does performance vary across records?",
            ),
        ),
        (
            "trailing_records",
            _build_ranked_records_chart(
                df,
                label_column,
                primary_metric,
                chart_id="bottom_primary_records",
                title=f"Lowest Records by {humanize_label(primary_metric)}"
                if primary_metric
                else "",
                lens="Tail Risk",
                description="Surface the weakest individual records that may need attention.",
                business_question="Which individual records are underperforming most?",
                ascending=True,
            ),
        ),
        (
            "distribution_secondary",
            _build_histogram(
                df,
                comparison_metric,
                chart_id="comparison_distribution",
                lens="Distribution",
                description="Review the spread of the strongest supporting metric in the sheet.",
                business_question="How consistent is the supporting metric across records?",
            ),
        ),
    ]

    return _select_meaningful_charts(candidates)


def _select_meaningful_charts(
    candidates: list[tuple[str, dict[str, Any] | None]],
    *,
    minimum_charts: int = 4,
    soft_maximum: int = 6,
) -> list[dict[str, Any]]:
    valid_candidates: list[dict[str, Any]] = []
    seen_ids: set[str] = set()

    for family, chart in candidates:
        if not chart or chart["id"] in seen_ids:
            continue

        valid_candidates.append(
            {
                "family": family,
                "chart": chart,
                "lens": chart.get("meta", {}).get("lens", "Overview"),
                "type": chart["type"],
            }
        )
        seen_ids.add(chart["id"])

    if len(valid_candidates) <= minimum_charts:
        return [candidate["chart"] for candidate in valid_candidates]

    selected: list[dict[str, Any]] = []
    selected_ids: set[str] = set()
    selected_families: set[str] = set()
    selected_lenses: set[str] = set()
    selected_types: set[str] = set()

    for candidate in valid_candidates:
        if len(selected) >= soft_maximum:
            break

        chart = candidate["chart"]
        chart_id = chart["id"]
        if chart_id in selected_ids:
            continue

        needs_minimum = len(selected) < minimum_charts
        adds_family = candidate["family"] not in selected_families
        adds_lens = candidate["lens"] not in selected_lenses
        adds_type = candidate["type"] not in selected_types

        if not (needs_minimum or adds_family or adds_lens or adds_type):
            continue

        selected.append(chart)
        selected_ids.add(chart_id)
        selected_families.add(candidate["family"])
        selected_lenses.add(candidate["lens"])
        selected_types.add(candidate["type"])

    target_count = min(minimum_charts, len(valid_candidates))
    if len(selected) < target_count:
        for candidate in valid_candidates:
            chart = candidate["chart"]
            if chart["id"] in selected_ids:
                continue

            selected.append(chart)
            selected_ids.add(chart["id"])
            if len(selected) >= target_count:
                break

    return selected


def _build_time_series_chart(
    df: pd.DataFrame,
    date_column: str | None,
    metric_column: str | None,
    *,
    chart_id: str,
    title: str,
    lens: str,
    description: str,
    business_question: str,
    chart_type: str,
) -> dict[str, Any] | None:
    if not date_column or not metric_column:
        return None

    trend_df = df[[date_column, metric_column]].dropna().copy()
    if trend_df.empty:
        return None

    trend_df["period"] = _derive_period_labels(trend_df[date_column])
    grouped = (
        trend_df.groupby("period")[metric_column]
        .sum()
        .reset_index()
        .rename(columns={metric_column: "value"})
    )
    if len(grouped) < 2:
        return None

    takeaway = _build_period_takeaway(grouped, metric_label=humanize_label(metric_column))
    return {
        "id": chart_id,
        "title": title,
        "type": chart_type,
        "xKey": "period",
        "yKeys": ["value"],
        "series": _dataframe_records(grouped),
        "meta": {
            "lens": lens,
            "description": description,
            "businessQuestion": business_question,
            "takeaway": takeaway,
        },
    }


def _build_average_time_series_chart(
    df: pd.DataFrame,
    date_column: str | None,
    metric_column: str | None,
    *,
    chart_id: str,
    title: str,
    lens: str,
    description: str,
    business_question: str,
) -> dict[str, Any] | None:
    if not date_column or not metric_column:
        return None

    trend_df = df[[date_column, metric_column]].dropna().copy()
    if trend_df.empty:
        return None

    trend_df["period"] = _derive_period_labels(trend_df[date_column])
    grouped = (
        trend_df.groupby("period")[metric_column]
        .mean()
        .reset_index()
        .rename(columns={metric_column: "value"})
    )
    if len(grouped) < 2:
        return None

    takeaway = _build_period_takeaway(
        grouped, metric_label=f"Average {humanize_label(metric_column)}"
    )
    return {
        "id": chart_id,
        "title": title,
        "type": "area",
        "xKey": "period",
        "yKeys": ["value"],
        "series": _dataframe_records(grouped),
        "meta": {
            "lens": lens,
            "description": description,
            "businessQuestion": business_question,
            "takeaway": takeaway,
        },
    }


def _build_record_count_trend_chart(
    df: pd.DataFrame,
    date_column: str | None,
    *,
    chart_id: str,
    title: str,
    lens: str,
    description: str,
    business_question: str,
) -> dict[str, Any] | None:
    if not date_column:
        return None

    trend_df = df[[date_column]].dropna().copy()
    if trend_df.empty:
        return None

    trend_df["period"] = _derive_period_labels(trend_df[date_column])
    grouped = trend_df.groupby("period").size().reset_index(name="value")
    if len(grouped) < 2:
        return None

    takeaway = _build_period_takeaway(grouped, metric_label="Record count")
    return {
        "id": chart_id,
        "title": title,
        "type": "line",
        "xKey": "period",
        "yKeys": ["value"],
        "series": _dataframe_records(grouped),
        "meta": {
            "lens": lens,
            "description": description,
            "businessQuestion": business_question,
            "takeaway": takeaway,
        },
    }


def _build_dual_metric_chart(
    df: pd.DataFrame,
    category_column: str | None,
    primary_metric: str | None,
    secondary_metric: str | None,
    *,
    chart_id: str,
    title: str,
    lens: str,
    description: str,
    business_question: str,
) -> dict[str, Any] | None:
    if not category_column or not primary_metric or not secondary_metric:
        return None

    grouped = (
        df[[category_column, primary_metric, secondary_metric]]
        .dropna(subset=[primary_metric, secondary_metric])
        .groupby(category_column, dropna=False)[[primary_metric, secondary_metric]]
        .sum()
        .sort_values(by=primary_metric, ascending=False)
        .head(6)
        .reset_index()
    )
    if grouped.empty:
        return None

    leader = _display_value(grouped.iloc[0][category_column])
    takeaway = (
        f"{leader} leads on {humanize_label(primary_metric).lower()} while also contributing "
        f"{humanize_label(secondary_metric).lower()}."
    )
    return {
        "id": chart_id,
        "title": title,
        "type": "bar",
        "categoryKey": category_column,
        "yKeys": [primary_metric, secondary_metric],
        "series": _dataframe_records(grouped),
        "meta": {
            "lens": lens,
            "description": description,
            "businessQuestion": business_question,
            "takeaway": takeaway,
        },
    }


def _build_ranked_records_chart(
    df: pd.DataFrame,
    label_column: str | None,
    metric_column: str | None,
    *,
    chart_id: str,
    title: str,
    lens: str,
    description: str,
    business_question: str,
    ascending: bool,
) -> dict[str, Any] | None:
    if not metric_column:
        return None

    columns = [metric_column]
    if label_column and label_column in df.columns and label_column != metric_column:
        columns.append(label_column)

    ranked = df[columns].dropna(subset=[metric_column]).copy()
    if len(ranked) < 3:
        return None

    if label_column and label_column in ranked.columns:
        ranked["label"] = ranked[label_column].map(_display_value)
    else:
        ranked["label"] = [f"Record {index + 1}" for index in range(len(ranked))]

    ranked = ranked.sort_values(metric_column, ascending=ascending).head(6).copy()
    ranked["label"] = _ensure_unique_labels(ranked["label"].astype(str).tolist())
    ranked = ranked[["label", metric_column]].rename(columns={metric_column: "value"})
    if ranked["value"].nunique() == 1:
        return None

    highlighted = ranked.iloc[0]
    direction = "lowest" if ascending else "highest"
    takeaway = (
        f"{highlighted['label']} is currently the {direction} record for "
        f"{humanize_label(metric_column).lower()}."
    )
    return {
        "id": chart_id,
        "title": title,
        "type": "bar",
        "categoryKey": "label",
        "valueKey": "value",
        "series": _dataframe_records(ranked),
        "meta": {
            "lens": lens,
            "description": description,
            "businessQuestion": business_question,
            "takeaway": takeaway,
        },
    }


def _build_grouped_metric_chart(
    df: pd.DataFrame,
    category_column: str | None,
    metric_column: str | None,
    *,
    chart_id: str,
    title: str,
    lens: str,
    description: str,
    business_question: str,
) -> dict[str, Any] | None:
    if not category_column or not metric_column:
        return None

    grouped = (
        df[[category_column, metric_column]]
        .dropna(subset=[metric_column])
        .groupby(category_column, dropna=False)[metric_column]
        .sum()
        .sort_values(ascending=False)
        .head(6)
        .reset_index()
        .rename(columns={metric_column: "value"})
    )
    if grouped.empty:
        return None

    leader = _display_value(grouped.iloc[0][category_column])
    takeaway = (
        f"{leader} is the leading {humanize_label(category_column).lower()} by "
        f"{humanize_label(metric_column).lower()}."
    )
    return {
        "id": chart_id,
        "title": title,
        "type": "bar",
        "categoryKey": category_column,
        "valueKey": "value",
        "series": _dataframe_records(grouped),
        "meta": {
            "lens": lens,
            "description": description,
            "businessQuestion": business_question,
            "takeaway": takeaway,
        },
    }


def _build_margin_chart(
    df: pd.DataFrame,
    category_column: str | None,
    revenue_column: str | None,
    profit_column: str | None,
    *,
    chart_id: str,
    title: str,
    lens: str,
    description: str,
    business_question: str,
) -> dict[str, Any] | None:
    if not category_column or not revenue_column or not profit_column:
        return None

    grouped = (
        df[[category_column, revenue_column, profit_column]]
        .dropna(subset=[revenue_column, profit_column])
        .groupby(category_column, dropna=False)[[revenue_column, profit_column]]
        .sum()
        .reset_index()
    )
    grouped = grouped[grouped[revenue_column] > 0]
    if len(grouped) < 2:
        return None

    grouped["margin_pct"] = (grouped[profit_column] / grouped[revenue_column]) * 100
    grouped = grouped.sort_values(by=revenue_column, ascending=False).head(6)
    leader = grouped.sort_values(by="margin_pct", ascending=False).iloc[0]
    laggard = grouped.sort_values(by="margin_pct", ascending=True).iloc[0]
    takeaway = (
        f"{_display_value(leader[category_column])} has the strongest margin at {float(leader['margin_pct']):.1f}%, "
        f"while {_display_value(laggard[category_column])} is the weakest."
    )
    return {
        "id": chart_id,
        "title": title,
        "type": "bar",
        "categoryKey": category_column,
        "valueKey": "margin_pct",
        "series": _dataframe_records(grouped[[category_column, "margin_pct"]]),
        "meta": {
            "lens": lens,
            "description": description,
            "businessQuestion": business_question,
            "takeaway": takeaway,
            "valueFormat": "percent",
        },
    }


def _build_average_metric_chart(
    df: pd.DataFrame,
    category_column: str | None,
    metric_column: str | None,
    *,
    chart_id: str,
    title: str,
    lens: str,
    description: str,
    business_question: str,
) -> dict[str, Any] | None:
    if not category_column or not metric_column:
        return None

    grouped = (
        df[[category_column, metric_column]]
        .dropna(subset=[metric_column])
        .groupby(category_column, dropna=False)[metric_column]
        .mean()
        .sort_values(ascending=False)
        .head(6)
        .reset_index()
        .rename(columns={metric_column: "value"})
    )
    if grouped.empty:
        return None

    leader = _display_value(grouped.iloc[0][category_column])
    takeaway = (
        f"{leader} delivers the highest average {humanize_label(metric_column).lower()} per record."
    )
    return {
        "id": chart_id,
        "title": title,
        "type": "bar",
        "categoryKey": category_column,
        "valueKey": "value",
        "series": _dataframe_records(grouped),
        "meta": {
            "lens": lens,
            "description": description,
            "businessQuestion": business_question,
            "takeaway": takeaway,
        },
    }


def _build_share_chart(
    df: pd.DataFrame,
    category_column: str | None,
    metric_column: str | None,
    *,
    chart_id: str,
    title: str,
    lens: str,
    description: str,
    business_question: str,
) -> dict[str, Any] | None:
    if not category_column or not metric_column:
        return None

    grouped = (
        df[[category_column, metric_column]]
        .dropna(subset=[metric_column])
        .groupby(category_column, dropna=False)[metric_column]
        .sum()
        .sort_values(ascending=False)
        .reset_index()
    )
    if len(grouped) < 2:
        return None

    top_grouped = grouped.head(5).copy()
    remainder = grouped.iloc[5:][metric_column].sum()
    total_metric = grouped[metric_column].sum()
    if total_metric == 0:
        return None

    if remainder > 0:
        top_grouped.loc[len(top_grouped)] = ["Other", remainder]

    top_grouped["share_pct"] = (top_grouped[metric_column] / total_metric) * 100
    leader = top_grouped.iloc[0]
    takeaway = (
        f"{_display_value(leader[category_column])} accounts for {float(leader['share_pct']):.1f}% "
        f"of total {humanize_label(metric_column).lower()}."
    )
    return {
        "id": chart_id,
        "title": title,
        "type": "bar",
        "categoryKey": category_column,
        "valueKey": "share_pct",
        "series": _dataframe_records(top_grouped[[category_column, "share_pct"]]),
        "meta": {
            "lens": lens,
            "description": description,
            "businessQuestion": business_question,
            "takeaway": takeaway,
            "valueFormat": "percent",
        },
    }


def _build_scatter_chart(
    df: pd.DataFrame,
    x_column: str | None,
    y_column: str | None,
    *,
    chart_id: str,
    title: str,
    lens: str,
    description: str,
    business_question: str,
) -> dict[str, Any] | None:
    if not x_column or not y_column:
        return None

    scatter_df = df[[x_column, y_column]].dropna().head(150).copy()
    if len(scatter_df) < 5:
        return None

    takeaway = (
        f"Use this view to spot whether higher {humanize_label(x_column).lower()} is translating into "
        f"better {humanize_label(y_column).lower()}."
    )
    return {
        "id": chart_id,
        "title": title,
        "type": "scatter",
        "xKey": x_column,
        "yKeys": [y_column],
        "series": _dataframe_records(scatter_df),
        "meta": {
            "lens": lens,
            "description": description,
            "businessQuestion": business_question,
            "takeaway": takeaway,
        },
    }


def _build_histogram(
    df: pd.DataFrame,
    column: str | None,
    *,
    chart_id: str,
    lens: str,
    description: str,
    business_question: str,
) -> dict[str, Any] | None:
    if not column:
        return None

    series = df[column].dropna()
    if series.empty:
        return None

    counts, bins = np.histogram(series, bins=min(8, max(4, len(series.unique()))))
    histogram_series = [
        {
            "bin": f"{bins[index]:.2f} - {bins[index + 1]:.2f}",
            "count": int(count),
        }
        for index, count in enumerate(counts)
    ]
    return {
        "id": chart_id,
        "title": f"{humanize_label(column)} Distribution",
        "type": "histogram",
        "categoryKey": "bin",
        "valueKey": "count",
        "series": histogram_series,
        "meta": {
            "lens": lens,
            "description": description,
            "businessQuestion": business_question,
            "takeaway": "Use distribution spread to spot skew, clustering, and unusual high-value records.",
        },
    }


def _build_category_count_chart(
    df: pd.DataFrame,
    category_column: str | None,
    *,
    chart_id: str,
    title: str,
    lens: str,
    description: str,
    business_question: str,
) -> dict[str, Any] | None:
    if not category_column:
        return None

    counts = df[category_column].value_counts(dropna=False).head(6).reset_index()
    counts.columns = [category_column, "count"]
    if counts.empty:
        return None

    return {
        "id": chart_id,
        "title": title,
        "type": "bar",
        "categoryKey": category_column,
        "valueKey": "count",
        "series": _dataframe_records(counts),
        "meta": {
            "lens": lens,
            "description": description,
            "businessQuestion": business_question,
            "takeaway": f"Use this to see where the dataset has the most operating coverage in {humanize_label(category_column).lower()}.",
        },
    }


def _build_period_takeaway(grouped: pd.DataFrame, metric_label: str) -> str:
    previous_value = float(grouped.iloc[-2]["value"])
    current_value = float(grouped.iloc[-1]["value"])
    current_period = str(grouped.iloc[-1]["period"])
    if previous_value == 0:
        return f"{metric_label} reached {current_value:,.0f} in {current_period}."

    delta = ((current_value - previous_value) / abs(previous_value)) * 100
    if abs(delta) < 0.5:
        return f"{metric_label} stayed broadly flat in {current_period}."

    direction = "up" if delta > 0 else "down"
    return f"{metric_label} was {direction} {abs(delta):.1f}% in {current_period} versus the prior period."


def _derive_period_labels(series: pd.Series) -> pd.Series:
    monthly_periods = series.dt.to_period("M")
    if monthly_periods.nunique() >= 2:
        return monthly_periods.astype(str)

    return series.dt.strftime("%Y-%m-%d").astype(str)


def _dataframe_records(df: pd.DataFrame) -> list[dict[str, Any]]:
    records = df.to_dict(orient="records")
    return [
        {str(key): make_json_safe(value) for key, value in row.items()}
        for row in records
    ]


def _display_value(value: Any) -> str:
    if pd.isna(value):
        return "Unknown"
    return str(value)


def _ensure_unique_labels(values: list[str]) -> list[str]:
    counts: dict[str, int] = {}
    labels: list[str] = []

    for value in values:
        count = counts.get(value, 0) + 1
        counts[value] = count
        labels.append(value if count == 1 else f"{value} #{count}")

    return labels
