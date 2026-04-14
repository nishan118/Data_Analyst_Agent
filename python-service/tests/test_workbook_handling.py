from __future__ import annotations

from pathlib import Path

import pandas as pd
from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_clean_data_handles_multi_sheet_workbooks(tmp_path: Path, storage_roots):
    workbook_path = storage_roots["uploads_root"] / "test_dataset" / "sample.xlsx"
    output_dir = storage_roots["datasets_root"] / "test_dataset"
    workbook_path.parent.mkdir(parents=True, exist_ok=True)

    orders = pd.DataFrame(
        {
            "Order Date": ["2025-01-01", "2025-01-02"],
            "Customer Name": ["Acme", "Nova"],
            "Sales": [1000, 1200],
        }
    )
    customers = pd.DataFrame(
        {
            "Customer Name": ["Acme", "Nova"],
            "Region": ["West", "East"],
        }
    )
    empty = pd.DataFrame(columns=["notes"])

    with pd.ExcelWriter(workbook_path, engine="openpyxl") as writer:
        orders.to_excel(writer, sheet_name="Orders", index=False)
        customers.to_excel(writer, sheet_name="Customers", index=False)
        empty.to_excel(writer, sheet_name="Empty Sheet", index=False)

    response = client.post(
        "/clean-data",
        json={
            "dataset_id": "test_dataset",
            "file_path": str(workbook_path),
            "output_dir": str(output_dir),
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["default_sheet"] == "Orders"
    assert len(payload["sheets"]) == 3

    statuses = {item["name"]: item["status"] for item in payload["sheets"]}
    assert statuses["Orders"] == "ready"
    assert statuses["Customers"] == "ready"
    assert statuses["Empty Sheet"] == "empty"


def test_clean_data_rejects_files_outside_upload_root(tmp_path: Path, storage_roots):
    workbook_path = tmp_path / "sample.xlsx"
    output_dir = storage_roots["datasets_root"] / "test_dataset"

    pd.DataFrame({"sales": [100]}).to_excel(workbook_path, index=False)

    response = client.post(
        "/clean-data",
        json={
            "dataset_id": "test_dataset",
            "file_path": str(workbook_path),
            "output_dir": str(output_dir),
        },
    )

    assert response.status_code == 400
    assert "Uploaded file path must stay within" in response.json()["detail"]
