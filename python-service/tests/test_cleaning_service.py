from __future__ import annotations

import pandas as pd

from app.services.cleaning_service import clean_dataframe


def test_clean_dataframe_normalizes_types_and_fills_missing():
    df = pd.DataFrame(
        {
            "Order Date": ["2025-01-01", "2025-01-02", None],
            "Sales Amount": ["100", "200", None],
            "Region ": [" West ", None, "East"],
        }
    )

    cleaned, report, schema = clean_dataframe(df)

    assert list(cleaned.columns) == ["order_date", "sales_amount", "region"]
    assert cleaned["sales_amount"].dtype.kind in {"f", "i"}
    assert cleaned["region"].isna().sum() == 0
    assert "order_date" in schema["dateColumns"]
    assert "sales_amount" in schema["numericColumns"]
    assert report["actions"]
