from __future__ import annotations

from fastapi import APIRouter, HTTPException

from app.models.schemas import CleanDataRequest, QueryDataRequest, SheetRequest
from app.services.analysis_service import generate_analysis, generate_summary
from app.services.chart_service import generate_chart_configs
from app.services.cleaning_service import clean_dataframe
from app.services.file_service import load_dataset_sheets, save_cleaned_dataframe
from app.services.query_service import execute_query
from app.utils.helpers import dataframe_to_records, metadata_path_from_cleaned, slugify, write_json

router = APIRouter()


@router.get("/health")
def health():
    return {"ok": True, "service": "python-analytics"}


@router.post("/clean-data")
def clean_data(request: CleanDataRequest):
    try:
        file_type, sheets = load_dataset_sheets(request.file_path)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    response_sheets = []
    valid_sheet_names: list[str] = []

    for sheet_name, df in sheets.items():
        key = slugify(sheet_name)
        if df.empty or df.dropna(how="all").empty:
            response_sheets.append(
                {
                    "name": sheet_name,
                    "key": key,
                    "status": "empty",
                    "row_count": int(len(df)),
                    "column_count": int(len(df.columns)),
                    "message": "This sheet is empty and cannot be analyzed.",
                    "cleaning_report": {"actions": [], "warnings": ["Sheet is empty."]},
                    "schema_profile": {
                        "columns": [],
                        "numericColumns": [],
                        "categoricalColumns": [],
                        "dateColumns": [],
                        "booleanColumns": [],
                    },
                    "sample_rows": [],
                }
            )
            continue

        cleaned, cleaning_report, schema_profile = clean_dataframe(df)
        cleaned_path = save_cleaned_dataframe(cleaned, request.output_dir, key)
        write_json(
            metadata_path_from_cleaned(cleaned_path),
            {
                "dataset_id": request.dataset_id,
                "sheet_name": sheet_name,
                "key": key,
                "cleaning_report": cleaning_report,
                "schema_profile": schema_profile,
            },
        )

        response_sheets.append(
            {
                "name": sheet_name,
                "key": key,
                "status": "ready",
                "row_count": int(len(cleaned)),
                "column_count": int(len(cleaned.columns)),
                "cleaned_path": cleaned_path,
                "cleaning_report": cleaning_report,
                "schema_profile": schema_profile,
                "sample_rows": dataframe_to_records(cleaned),
            }
        )
        valid_sheet_names.append(sheet_name)

    default_sheet = valid_sheet_names[0] if valid_sheet_names else (response_sheets[0]["name"] if response_sheets else "")
    return {
        "dataset_id": request.dataset_id,
        "file_type": file_type,
        "default_sheet": default_sheet,
        "sheets": response_sheets,
    }


@router.post("/analyze")
def analyze(request: SheetRequest):
    try:
        return generate_analysis(request.cleaned_path)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/generate-charts")
def generate_charts(request: SheetRequest):
    try:
        return {"charts": generate_chart_configs(request.cleaned_path)}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/generate-summary")
def generate_summary_endpoint(request: SheetRequest):
    try:
        return generate_summary(request.cleaned_path)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/query-data")
def query_data(request: QueryDataRequest):
    try:
        return execute_query(request.cleaned_path, request.plan.model_dump())
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
