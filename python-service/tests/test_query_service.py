from __future__ import annotations

import pandas as pd

from app.services.query_service import _build_message


def test_build_message_uses_result_values_for_summary():
    plan = {
        "intent": "summary",
        "metrics": [
            {"column": "sales", "operation": "sum", "alias": "total_sales"},
        ],
        "explanation": "Summarize the primary numeric metric.",
    }
    result_df = pd.DataFrame([{"total_sales": 12500}])

    message = _build_message(plan, result_df)

    assert message == "Total sales is 12,500."


def test_build_message_uses_result_values_for_ranking():
    plan = {
        "intent": "ranking",
        "group_by": ["customer_name"],
        "metrics": [
            {"column": "sales", "operation": "sum", "alias": "total_sales"},
        ],
        "sort": [{"column": "total_sales", "direction": "desc"}],
        "explanation": "Rank top groups by the primary numeric metric.",
    }
    result_df = pd.DataFrame(
        [
            {"customer_name": "Acme", "total_sales": 1200},
            {"customer_name": "Nova", "total_sales": 950},
        ]
    )

    message = _build_message(plan, result_df)

    assert message == "Showing the top 2 results by total sales, grouped by customer name. Acme leads with 1,200."


def test_build_message_handles_empty_results():
    message = _build_message({"intent": "summary", "metrics": []}, pd.DataFrame())

    assert message == "No rows matched that question for the selected sheet."
