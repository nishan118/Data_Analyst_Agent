from __future__ import annotations

from typing import Any
from pathlib import Path

import pandas as pd

from app.services.file_service import resolve_cleaned_dataset_path
from app.utils.helpers import (
    build_schema_profile,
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
    metadata_path_from_cleaned,
    read_json,
)


def load_dataframe(cleaned_path: str | Path) -> pd.DataFrame:
    safe_path = resolve_cleaned_dataset_path(cleaned_path)
    return pd.read_parquet(safe_path)


def load_sheet_metadata(cleaned_path: str | Path) -> dict[str, Any]:
    safe_path = resolve_cleaned_dataset_path(cleaned_path)
    metadata_path = metadata_path_from_cleaned(safe_path)
    if metadata_path.exists():
        return read_json(metadata_path)
    return {
        "cleaning_report": {"actions": [], "warnings": []},
        "schema_profile": build_schema_profile(load_dataframe(safe_path)),
    }


def generate_analysis(cleaned_path: str) -> dict[str, Any]:
    df = load_dataframe(cleaned_path)
    metadata = load_sheet_metadata(cleaned_path)
    schema_profile = metadata.get("schema_profile", build_schema_profile(df))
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
    primary_category = choose_primary_category(schema_profile)
    primary_date = choose_primary_date(schema_profile)

    kpis = _build_kpis(df, primary_metric, profit_metric, secondary_metric, primary_date)
    statistics = _build_statistics(
        df,
        schema_profile,
        primary_metric,
        profit_metric,
        secondary_metric,
        volume_metric,
        primary_category,
        primary_date,
    )
    suggested_questions = _build_suggested_questions(
        primary_metric, secondary_metric, primary_category, primary_date
    )

    return {
        "kpis": kpis,
        "statistics": statistics,
        "schema_profile": schema_profile,
        "cleaning_report": metadata.get("cleaning_report", {"actions": [], "warnings": []}),
        "suggested_questions": suggested_questions,
    }


def generate_summary(cleaned_path: str) -> dict[str, Any]:
    analysis = generate_analysis(cleaned_path)
    schema_profile = analysis["schema_profile"]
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
    summary = {
        "dataset_overview": analysis["statistics"].get("datasetOverview", {}),
        "kpis": analysis["kpis"],
        "primary_metric": primary_metric,
        "profit_metric": profit_metric,
        "secondary_metric": secondary_metric,
        "volume_metric": volume_metric,
        "primary_category": choose_primary_category(schema_profile),
        "primary_date": choose_primary_date(schema_profile),
        "top_categories": analysis["statistics"].get("topCategories", {}),
        "trend_summary": analysis["statistics"].get("trendSummary", ""),
        "outliers": analysis["statistics"].get("outliers", {}),
        "recommendation": analysis["statistics"].get("recommendation"),
        "cleaning_actions": analysis["cleaning_report"].get("actions", []),
        "warnings": analysis["cleaning_report"].get("warnings", []),
        "suggested_questions": analysis["suggested_questions"],
    }
    return {"summary": summary}


def _build_kpis(
    df: pd.DataFrame,
    primary_metric: str | None,
    profit_metric: str | None,
    secondary_metric: str | None,
    primary_date: str | None,
) -> list[dict[str, Any]]:
    kpis: list[dict[str, Any]] = [
        {"id": "record_count", "label": "Records", "value": int(len(df))}
    ]

    if primary_metric:
        total_value = float(df[primary_metric].dropna().sum())
        kpis.append(
            {
                "id": f"total_{primary_metric}",
                "label": f"Total {humanize_label(primary_metric)}",
                "value": round(total_value, 2),
                "trend": _compute_metric_change(df, primary_date, primary_metric),
            }
        )

    if profit_metric:
        total_secondary = float(df[profit_metric].dropna().sum())
        kpis.append(
            {
                "id": f"total_{profit_metric}",
                "label": f"Total {humanize_label(profit_metric)}",
                "value": round(total_secondary, 2),
                "trend": _compute_metric_change(df, primary_date, profit_metric),
            }
        )

    if primary_metric and profit_metric:
        total_primary = float(df[primary_metric].dropna().sum())
        total_secondary = float(df[profit_metric].dropna().sum())
        if total_primary:
            kpis.append(
                {
                    "id": "overall_margin_pct",
                    "label": "Overall Margin",
                    "value": f"{(total_secondary / total_primary) * 100:.1f}%",
                    "trend": _compute_ratio_change(
                        df, primary_date, numerator_column=profit_metric, denominator_column=primary_metric
                    ),
                }
            )
    elif secondary_metric:
        secondary_series = df[secondary_metric].dropna()
        if not secondary_series.empty:
            kpis.append(
                {
                    "id": f"avg_{secondary_metric}",
                    "label": f"Average {humanize_label(secondary_metric)}",
                    "value": round(float(secondary_series.mean()), 2),
                }
            )
    elif primary_metric:
        average_value = float(df[primary_metric].dropna().mean()) if df[primary_metric].dropna().any() else 0.0
        kpis.append(
            {
                "id": f"avg_{primary_metric}",
                "label": f"Average {humanize_label(primary_metric)}",
                "value": round(average_value, 2),
            }
        )

    return [kpi for kpi in kpis if kpi.get("value") not in (None, "")][:4]


def _build_statistics(
    df: pd.DataFrame,
    schema_profile: dict[str, Any],
    primary_metric: str | None,
    profit_metric: str | None,
    secondary_metric: str | None,
    volume_metric: str | None,
    primary_category: str | None,
    primary_date: str | None,
) -> dict[str, Any]:
    overview = {
        "rowCount": int(len(df)),
        "columnCount": int(len(df.columns)),
        "numericColumnCount": int(len(schema_profile.get("numericColumns", []))),
        "categoricalColumnCount": int(len(schema_profile.get("categoricalColumns", []))),
    }
    top_categories: dict[str, list[dict[str, Any]]] = {}
    trend_summary = ""
    outliers: dict[str, Any] = {}

    if primary_category:
        top_categories.update(
            _build_top_category_snapshots(df, schema_profile, primary_category, primary_metric)
        )

    if primary_date and primary_metric:
        trend_summary = _build_trend_summary(df, primary_date, primary_metric)

    if primary_metric:
        outliers = _build_outlier_summary(df, primary_metric)

    recommendation = _build_business_recommendation(
        df,
        schema_profile,
        primary_metric,
        profit_metric,
        secondary_metric,
        volume_metric,
        primary_date,
    )

    return {
        "datasetOverview": overview,
        "topCategories": top_categories,
        "trendSummary": trend_summary,
        "outliers": outliers,
        "recommendation": recommendation,
    }


def _build_top_category_snapshots(
    df: pd.DataFrame,
    schema_profile: dict[str, Any],
    primary_category: str,
    primary_metric: str | None,
) -> dict[str, list[dict[str, Any]]]:
    top_categories: dict[str, list[dict[str, Any]]] = {}
    candidate_dimensions = [
        primary_category,
        choose_mix_category(schema_profile, exclude=[primary_category]),
        choose_geo_category(schema_profile, exclude=[primary_category]),
    ]

    for dimension in [value for value in candidate_dimensions if value]:
        if dimension in top_categories:
            continue

        if primary_metric:
            grouped = (
                df.groupby(dimension, dropna=False)[primary_metric]
                .sum()
                .sort_values(ascending=False)
                .head(5)
                .reset_index()
            )
            grouped.columns = [dimension, primary_metric]
            top_categories[dimension] = [
                {dimension: make_json_safe(row[dimension]), primary_metric: make_json_safe(row[primary_metric])}
                for _, row in grouped.iterrows()
            ]
        else:
            counts = df[dimension].value_counts(dropna=False).head(5).reset_index()
            counts.columns = [dimension, "count"]
            top_categories[dimension] = [
                {dimension: make_json_safe(row[dimension]), "count": make_json_safe(row["count"])}
                for _, row in counts.iterrows()
            ]

    return top_categories


def _build_trend_summary(df: pd.DataFrame, date_column: str, metric_column: str) -> str:
    trend = _aggregate_metric_by_period(df, date_column, metric_column)
    if len(trend) < 2:
        return ""

    previous_value = float(trend.iloc[-2]["value"])
    current_value = float(trend.iloc[-1]["value"])
    current_period = str(trend.iloc[-1]["period"])

    if previous_value == 0:
        return f"{humanize_label(metric_column)} reached {current_value:,.0f} in {current_period}."

    delta = ((current_value - previous_value) / abs(previous_value)) * 100
    if abs(delta) < 0.5:
        return (
            f"{humanize_label(metric_column)} held steady in {current_period}, moving only "
            f"{abs(delta):.1f}% versus the prior period."
        )

    direction = "increased" if delta > 0 else "decreased"
    return (
        f"{humanize_label(metric_column)} {direction} by {abs(delta):.1f}% in {current_period} "
        "compared with the previous period."
    )


def _build_outlier_summary(df: pd.DataFrame, metric_column: str) -> dict[str, Any]:
    metric_series = df[metric_column].dropna()
    if metric_series.empty:
        return {}

    q1 = metric_series.quantile(0.25)
    q3 = metric_series.quantile(0.75)
    iqr = q3 - q1
    lower = q1 - 1.5 * iqr
    upper = q3 + 1.5 * iqr
    outlier_count = int(((metric_series < lower) | (metric_series > upper)).sum())
    return {
        "metric": metric_column,
        "count": outlier_count,
        "lowerBound": float(lower),
        "upperBound": float(upper),
    }


def _build_suggested_questions(
    primary_metric: str | None,
    secondary_metric: str | None,
    primary_category: str | None,
    primary_date: str | None,
) -> list[str]:
    suggestions: list[str] = []

    if primary_category and primary_metric:
        suggestions.append(
            f"Which {primary_category.replace('_', ' ')} drives the most {primary_metric.replace('_', ' ')}?"
        )

    if primary_category and secondary_metric and primary_metric:
        suggestions.append(
            f"Which {primary_category.replace('_', ' ')} has the strongest {secondary_metric.replace('_', ' ')} margin?"
        )

    if primary_metric and primary_date:
        suggestions.append(
            f"How is {primary_metric.replace('_', ' ')} trending over time?"
        )

    if primary_category:
        suggestions.append(
            f"Where should we focus first to improve performance across {primary_category.replace('_', ' ')}?"
        )

    if not suggestions:
        suggestions = [
            "Show me the strongest drivers in this dataset",
            "Which segment is underperforming?",
            "Where should the business focus next?",
        ]

    return suggestions[:4]


def _compute_metric_change(
    df: pd.DataFrame, date_column: str | None, metric_column: str
) -> dict[str, Any] | None:
    if not date_column:
        return None

    trend = _aggregate_metric_by_period(df, date_column, metric_column)
    return _to_trend_delta(trend)


def _compute_ratio_change(
    df: pd.DataFrame,
    date_column: str | None,
    numerator_column: str,
    denominator_column: str,
) -> dict[str, Any] | None:
    if not date_column:
        return None

    ratio_trend = _aggregate_ratio_by_period(df, date_column, numerator_column, denominator_column)
    return _to_trend_delta(ratio_trend)


def _to_trend_delta(trend: pd.DataFrame) -> dict[str, Any] | None:
    if len(trend) < 2:
        return None

    previous_value = float(trend.iloc[-2]["value"])
    current_value = float(trend.iloc[-1]["value"])

    if previous_value == 0:
        return None

    delta = ((current_value - previous_value) / abs(previous_value)) * 100
    if abs(delta) < 0.5:
        direction = "flat"
    else:
        direction = "up" if delta > 0 else "down"

    return {
        "direction": direction,
        "value": round(abs(delta), 1),
    }


def _aggregate_metric_by_period(
    df: pd.DataFrame, date_column: str, metric_column: str, operation: str = "sum"
) -> pd.DataFrame:
    trend_df = df[[date_column, metric_column]].dropna().copy()
    if trend_df.empty:
        return pd.DataFrame(columns=["period", "value"])

    period_labels = _derive_period_labels(trend_df[date_column])
    trend_df["__period__"] = period_labels
    grouped = (
        trend_df.groupby("__period__")[metric_column]
        .agg(operation)
        .reset_index()
        .rename(columns={"__period__": "period", metric_column: "value"})
    )
    return grouped


def _aggregate_ratio_by_period(
    df: pd.DataFrame,
    date_column: str,
    numerator_column: str,
    denominator_column: str,
) -> pd.DataFrame:
    ratio_df = df[[date_column, numerator_column, denominator_column]].dropna().copy()
    if ratio_df.empty:
        return pd.DataFrame(columns=["period", "value"])

    ratio_df["__period__"] = _derive_period_labels(ratio_df[date_column])
    grouped = (
        ratio_df.groupby("__period__")[[numerator_column, denominator_column]]
        .sum()
        .reset_index()
    )
    grouped = grouped[grouped[denominator_column] != 0]
    if grouped.empty:
        return pd.DataFrame(columns=["period", "value"])

    grouped["value"] = (grouped[numerator_column] / grouped[denominator_column]) * 100
    return grouped.rename(columns={"__period__": "period"})[["period", "value"]]


def _derive_period_labels(series: pd.Series) -> pd.Series:
    monthly_periods = series.dt.to_period("M")
    if monthly_periods.nunique() >= 2:
        return monthly_periods.astype(str)

    daily_periods = series.dt.strftime("%Y-%m-%d")
    return daily_periods.astype(str)


def _build_business_recommendation(
    df: pd.DataFrame,
    schema_profile: dict[str, Any],
    primary_metric: str | None,
    profit_metric: str | None,
    secondary_metric: str | None,
    volume_metric: str | None,
    primary_date: str | None,
) -> dict[str, Any]:
    strategy_dimension = (
        choose_mix_category(schema_profile)
        or choose_geo_category(schema_profile)
        or choose_entity_category(schema_profile)
    )
    concentration_dimension = (
        choose_entity_category(schema_profile, exclude=[strategy_dimension] if strategy_dimension else None)
        or strategy_dimension
    )

    margin_recommendation = _build_margin_recommendation(
        df, primary_metric, profit_metric, strategy_dimension
    )
    if margin_recommendation:
        return margin_recommendation

    trend_recommendation = _build_trend_recommendation(
        df, primary_metric, primary_date, strategy_dimension
    )
    if trend_recommendation:
        return trend_recommendation

    concentration_recommendation = _build_concentration_recommendation(
        df, primary_metric, concentration_dimension
    )
    if concentration_recommendation:
        return concentration_recommendation

    return _build_growth_recommendation(
        df,
        primary_metric,
        secondary_metric,
        volume_metric,
        strategy_dimension,
    )


def _build_margin_recommendation(
    df: pd.DataFrame,
    primary_metric: str | None,
    secondary_metric: str | None,
    dimension: str | None,
) -> dict[str, Any] | None:
    if not primary_metric or not secondary_metric or not dimension:
        return None

    grouped = (
        df[[dimension, primary_metric, secondary_metric]]
        .dropna(subset=[primary_metric, secondary_metric])
        .groupby(dimension, dropna=False)
        .agg(
            total_primary=(primary_metric, "sum"),
            total_secondary=(secondary_metric, "sum"),
            records=(secondary_metric, "size"),
        )
        .reset_index()
    )
    grouped = grouped[grouped["total_primary"] > 0]
    if len(grouped) < 2:
        return None

    grouped["margin_pct"] = (grouped["total_secondary"] / grouped["total_primary"]) * 100
    total_primary = float(grouped["total_primary"].sum())
    overall_margin = float(grouped["total_secondary"].sum() / total_primary * 100)
    grouped["share_pct"] = (grouped["total_primary"] / total_primary) * 100

    material = grouped[grouped["share_pct"] >= 12].copy()
    if material.empty:
        material = grouped.nlargest(min(3, len(grouped)), "total_primary").copy()

    low_margin = material[material["margin_pct"] < overall_margin - 2].copy()
    if low_margin.empty:
        return None

    target = low_margin.sort_values(
        by=["share_pct", "margin_pct"], ascending=[False, True]
    ).iloc[0]
    benchmark_pool = material[material[dimension] != target[dimension]]
    if benchmark_pool.empty:
        return None

    benchmark = benchmark_pool.sort_values(
        by=["margin_pct", "total_primary"], ascending=[False, False]
    ).iloc[0]
    margin_gap = float(benchmark["margin_pct"] - target["margin_pct"])
    if margin_gap < 3:
        return None

    target_name = _format_dimension_value(target[dimension])
    benchmark_name = _format_dimension_value(benchmark[dimension])
    priority = "high" if float(target["share_pct"]) >= 25 or margin_gap >= 6 else "medium"

    return {
        "title": f"Lift margin in {target_name}",
        "priority": priority,
        "summary": (
            f"{target_name} is large enough to move overall performance, but it is converting "
            f"{humanize_label(primary_metric).lower()} into {humanize_label(secondary_metric).lower()} "
            "less efficiently than the rest of the portfolio."
        ),
        "evidence": [
            (
                f"{target_name} contributes {float(target['share_pct']):.1f}% of "
                f"{humanize_label(primary_metric).lower()} at only {float(target['margin_pct']):.1f}% margin."
            ),
            (
                f"The portfolio average margin is {overall_margin:.1f}%, while {benchmark_name} is running at "
                f"{float(benchmark['margin_pct']):.1f}%."
            ),
        ],
        "actions": [
            f"Review pricing, discounting, and cost-to-serve drivers in {target_name}.",
            f"Shift marketing or product mix toward the higher-margin playbook already visible in {benchmark_name}.",
            f"Track margin recovery weekly until {target_name} closes at least half of the {margin_gap:.1f}-point gap.",
        ],
    }


def _build_trend_recommendation(
    df: pd.DataFrame,
    primary_metric: str | None,
    primary_date: str | None,
    dimension: str | None,
) -> dict[str, Any] | None:
    if not primary_metric or not primary_date:
        return None

    trend = _aggregate_metric_by_period(df, primary_date, primary_metric)
    if len(trend) < 2:
        return None

    previous_value = float(trend.iloc[-2]["value"])
    current_value = float(trend.iloc[-1]["value"])
    if previous_value == 0:
        return None

    delta = ((current_value - previous_value) / abs(previous_value)) * 100
    if delta >= -5:
        return None

    latest_period = str(trend.iloc[-1]["period"])
    previous_period = str(trend.iloc[-2]["period"])
    focus_text = ""
    if dimension:
        focus = _latest_period_leader(df, primary_date, dimension, primary_metric)
        if focus:
            focus_text = f" Protect demand in {focus} first, then address slower segments."

    return {
        "title": "Reverse the latest sales slowdown",
        "priority": "high" if delta <= -10 else "medium",
        "summary": (
            f"{humanize_label(primary_metric)} fell in the latest period, which makes near-term demand recovery "
            f"the clearest lever for improving business performance.{focus_text}"
        ),
        "evidence": [
            (
                f"{humanize_label(primary_metric)} moved from {previous_value:,.0f} in {previous_period} "
                f"to {current_value:,.0f} in {latest_period}, a decline of {abs(delta):.1f}%."
            ),
            "Sustained declines usually compound quickly if they are not addressed in the next operating cycle.",
        ],
        "actions": [
            "Inspect the accounts, products, or regions that softened in the latest period.",
            "Launch a short-cycle recovery plan focused on reactivation, pricing discipline, and pipeline quality.",
            "Review the next two periods against a recovery target before scaling spend further.",
        ],
    }


def _build_concentration_recommendation(
    df: pd.DataFrame,
    primary_metric: str | None,
    dimension: str | None,
) -> dict[str, Any] | None:
    if not primary_metric or not dimension:
        return None

    grouped = (
        df[[dimension, primary_metric]]
        .dropna(subset=[primary_metric])
        .groupby(dimension, dropna=False)[primary_metric]
        .sum()
        .sort_values(ascending=False)
        .reset_index()
    )
    if len(grouped) < 3:
        return None

    total_metric = float(grouped[primary_metric].sum())
    if total_metric == 0:
        return None

    top_name = _format_dimension_value(grouped.iloc[0][dimension])
    top_share = float(grouped.iloc[0][primary_metric] / total_metric * 100)
    top_three_share = float(grouped.head(3)[primary_metric].sum() / total_metric * 100)

    if top_share < 40 and top_three_share < 75:
        return None

    return {
        "title": f"Reduce dependency on {top_name}",
        "priority": "medium",
        "summary": (
            f"The business is relying heavily on a small share of {humanize_label(dimension).lower()} values, "
            "which creates avoidable concentration risk."
        ),
        "evidence": [
            (
                f"{top_name} alone represents {top_share:.1f}% of {humanize_label(primary_metric).lower()}."
            ),
            (
                f"The top three {humanize_label(dimension).lower()} values account for {top_three_share:.1f}% "
                f"of total {humanize_label(primary_metric).lower()}."
            ),
        ],
        "actions": [
            "Create growth plans for the next-best segments instead of overfunding the current leader.",
            "Set a diversification target tied to the share contributed by the top segment.",
            "Track whether new wins are broadening the base instead of deepening existing concentration.",
        ],
    }


def _build_growth_recommendation(
    df: pd.DataFrame,
    primary_metric: str | None,
    secondary_metric: str | None,
    volume_metric: str | None,
    dimension: str | None,
) -> dict[str, Any]:
    if not primary_metric or not dimension:
        return {
            "title": "Protect the strongest revenue driver",
            "priority": "low",
            "summary": "Keep building on the strongest-performing slice of the business while monitoring changes in momentum.",
            "evidence": [
                "The current sheet does not expose a single obvious underperformance pocket.",
            ],
            "actions": [
                "Double down on the best-performing segment already visible in the dashboard.",
                "Test one adjacent segment each cycle and compare results before scaling.",
            ],
        }

    grouped = (
        df[[dimension, primary_metric] + ([secondary_metric] if secondary_metric else []) + ([volume_metric] if volume_metric else [])]
        .dropna(subset=[primary_metric])
        .groupby(dimension, dropna=False)
        .agg(total_primary=(primary_metric, "sum"))
        .reset_index()
        .sort_values("total_primary", ascending=False)
    )
    if grouped.empty:
        return {
            "title": "Protect the strongest revenue driver",
            "priority": "low",
            "summary": "Keep building on the strongest-performing slice of the business while monitoring changes in momentum.",
            "evidence": ["No clear grouped opportunity was available in this sheet."],
            "actions": [
                "Use the top chart views to validate where growth is most sustainable.",
                "Focus the next operating cycle on the strongest dimension in the data.",
            ],
        }

    leader_name = _format_dimension_value(grouped.iloc[0][dimension])
    leader_value = float(grouped.iloc[0]["total_primary"])
    summary = (
        f"{leader_name} is the current leader in {humanize_label(primary_metric).lower()}, so the next best move "
        "is to protect that strength and scale adjacent opportunities without diluting performance."
    )
    evidence = [
        f"{leader_name} currently leads with {leader_value:,.0f} in {humanize_label(primary_metric).lower()}."
    ]
    if secondary_metric and secondary_metric in df.columns:
        total_secondary = float(df[secondary_metric].dropna().sum())
        if total_secondary:
            evidence.append(
                f"The sheet is also tracking {humanize_label(secondary_metric).lower()}, which allows you to monitor whether growth remains efficient."
            )
    if volume_metric and volume_metric in df.columns:
        evidence.append(
            f"Watch {humanize_label(volume_metric).lower()} alongside {humanize_label(primary_metric).lower()} so volume growth does not hide weaker unit economics."
        )

    return {
        "title": f"Scale the playbook working in {leader_name}",
        "priority": "low",
        "summary": summary,
        "evidence": evidence,
        "actions": [
            f"Identify what is making {leader_name} outperform and replicate it in the next-best segment.",
            "Expand in controlled tests so you can compare margin and conversion, not just topline growth.",
            "Use the profitability and mix charts to confirm that incremental growth stays healthy.",
        ],
    }


def _latest_period_leader(
    df: pd.DataFrame,
    date_column: str,
    dimension: str,
    metric_column: str,
) -> str | None:
    sample = df[[date_column, dimension, metric_column]].dropna().copy()
    if sample.empty:
        return None

    sample["__period__"] = _derive_period_labels(sample[date_column])
    latest_period = str(sample["__period__"].iloc[-1])
    latest = sample[sample["__period__"] == latest_period]
    if latest.empty:
        return None

    grouped = (
        latest.groupby(dimension, dropna=False)[metric_column]
        .sum()
        .sort_values(ascending=False)
        .reset_index()
    )
    if grouped.empty:
        return None

    return _format_dimension_value(grouped.iloc[0][dimension])


def _format_dimension_value(value: Any) -> str:
    if pd.isna(value):
        return "Unknown"
    return str(value)
