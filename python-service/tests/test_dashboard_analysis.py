from __future__ import annotations

from pathlib import Path

import pandas as pd
import pytest

from app.services.analysis_service import generate_analysis, generate_summary
from app.services.chart_service import generate_chart_configs
from app.utils.helpers import build_schema_profile, metadata_path_from_cleaned, write_json


def _prepare_cleaned_dataset(tmp_path: Path, storage_roots) -> str:
    df = pd.DataFrame(
        {
            "order_date": pd.to_datetime(
                [
                    "2025-01-05",
                    "2025-01-11",
                    "2025-01-20",
                    "2025-02-04",
                    "2025-02-15",
                    "2025-02-27",
                    "2025-03-06",
                    "2025-03-17",
                    "2025-03-24",
                    "2025-03-28",
                ]
            ),
            "customer_name": [
                "Acme Corp",
                "BlueWave LLC",
                "Nova Retail",
                "Acme Corp",
                "GreenLeaf Stores",
                "Nova Retail",
                "Acme Corp",
                "BlueWave LLC",
                "Prime Mart",
                "Nova Retail",
            ],
            "product_category": [
                "Electronics",
                "Furniture",
                "Electronics",
                "Electronics",
                "Office Supplies",
                "Furniture",
                "Electronics",
                "Office Supplies",
                "Furniture",
                "Electronics",
            ],
            "region": [
                "West",
                "North",
                "East",
                "West",
                "South",
                "East",
                "West",
                "North",
                "South",
                "East",
            ],
            "sales": [12000, 3200, 5400, 14800, 1800, 4600, 9100, 2100, 3900, 4900],
            "profit": [2500, 640, 980, 2050, 180, 320, 1250, 150, 290, 410],
            "quantity": [4, 16, 9, 5, 18, 11, 4, 13, 10, 8],
        }
    )

    cleaned_path = storage_roots["datasets_root"] / "orders.parquet"
    df.to_parquet(cleaned_path)
    write_json(
        metadata_path_from_cleaned(cleaned_path),
        {
            "cleaning_report": {"actions": [], "warnings": []},
            "schema_profile": build_schema_profile(df),
        },
    )
    return str(cleaned_path)


def test_generate_chart_configs_builds_a_full_business_dashboard(
    tmp_path: Path, storage_roots
):
    cleaned_path = _prepare_cleaned_dataset(tmp_path, storage_roots)

    charts = generate_chart_configs(cleaned_path)

    assert 4 <= len(charts) <= 6
    assert any(chart["id"] == "sales_trend" for chart in charts)
    assert any(chart["id"] == "margin_by_dimension" for chart in charts)
    assert any(chart["id"] == "concentration_share" for chart in charts)
    assert any(chart["meta"]["lens"] == "Profitability" for chart in charts)


def test_generate_summary_includes_recommendation_and_trend_kpis(
    tmp_path: Path, storage_roots
):
    cleaned_path = _prepare_cleaned_dataset(tmp_path, storage_roots)

    analysis = generate_analysis(cleaned_path)
    summary = generate_summary(cleaned_path)["summary"]

    assert any(kpi["id"] == "overall_margin_pct" for kpi in analysis["kpis"])
    assert summary["trend_summary"]
    assert summary["recommendation"]["title"]
    assert summary["recommendation"]["summary"]
    assert summary["recommendation"]["actions"]
    assert summary["recommendation"]["evidence"]


def test_generate_analysis_rejects_paths_outside_dataset_root(
    tmp_path: Path, storage_roots
):
    cleaned_path = tmp_path / "orders.parquet"
    pd.DataFrame({"sales": [1200]}).to_parquet(cleaned_path)

    with pytest.raises(ValueError, match="Cleaned dataset path must stay within"):
        generate_analysis(str(cleaned_path))


def test_generate_chart_configs_reaches_four_meaningful_charts_for_date_metric_data(
    tmp_path: Path, storage_roots
):
    df = pd.DataFrame(
        {
            "order_date": pd.to_datetime(
                [
                    "2025-01-05",
                    "2025-01-12",
                    "2025-01-20",
                    "2025-02-03",
                    "2025-02-12",
                    "2025-02-20",
                ]
            ),
            "sales": [1200, 1450, 980, 1625, 1710, 1580],
        }
    )

    cleaned_path = storage_roots["datasets_root"] / "trend_only.parquet"
    df.to_parquet(cleaned_path)
    write_json(
        metadata_path_from_cleaned(cleaned_path),
        {
            "cleaning_report": {"actions": [], "warnings": []},
            "schema_profile": build_schema_profile(df),
        },
    )

    charts = generate_chart_configs(str(cleaned_path))
    chart_ids = {chart["id"] for chart in charts}

    assert len(charts) >= 4
    assert "sales_trend" in chart_ids
    assert "primary_average_trend" in chart_ids
    assert "record_count_trend" in chart_ids
    assert "top_primary_records" in chart_ids
