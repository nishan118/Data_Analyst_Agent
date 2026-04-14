from __future__ import annotations

from pathlib import Path

import pandas as pd

from app.config import get_settings


def resolve_upload_file_path(file_path: str | Path) -> Path:
    return _resolve_storage_path(
        file_path,
        get_settings().uploads_root,
        label="Uploaded file path",
        require_exists=True,
        require_file=True,
    )


def resolve_cleaned_dataset_path(cleaned_path: str | Path) -> Path:
    resolved = _resolve_storage_path(
        cleaned_path,
        get_settings().datasets_root,
        label="Cleaned dataset path",
        require_exists=True,
        require_file=True,
    )
    if resolved.suffix.lower() != ".parquet":
        raise ValueError("Cleaned dataset path must point to a Parquet file.")
    return resolved


def resolve_dataset_output_dir(output_dir: str | Path) -> Path:
    return _resolve_storage_path(
        output_dir,
        get_settings().datasets_root,
        label="Dataset output directory",
        require_exists=False,
        require_directory=True,
    )


def _resolve_storage_path(
    candidate_path: str | Path,
    allowed_root: Path,
    *,
    label: str,
    require_exists: bool,
    require_file: bool = False,
    require_directory: bool = False,
) -> Path:
    resolved_root = allowed_root.resolve()
    resolved_candidate = Path(candidate_path).expanduser().resolve(strict=False)

    if not _is_relative_to(resolved_candidate, resolved_root):
        raise ValueError(f"{label} must stay within {resolved_root}.")

    if require_exists and not resolved_candidate.exists():
        raise FileNotFoundError(f"{label} was not found.")

    if require_file and resolved_candidate.exists() and not resolved_candidate.is_file():
        raise ValueError(f"{label} must point to a file.")

    if require_directory and resolved_candidate.exists() and not resolved_candidate.is_dir():
        raise ValueError(f"{label} must point to a directory.")

    return resolved_candidate


def _is_relative_to(candidate: Path, parent: Path) -> bool:
    try:
        candidate.relative_to(parent)
        return True
    except ValueError:
        return False


def load_dataset_sheets(file_path: str) -> tuple[str, dict[str, pd.DataFrame]]:
    path = resolve_upload_file_path(file_path)
    extension = path.suffix.lower()

    if extension == ".csv":
        return "csv", {"Data": _read_csv_with_fallbacks(path)}

    if extension in {".xlsx", ".xls"}:
        workbook = pd.ExcelFile(path)
        sheets = {
            sheet_name: pd.read_excel(path, sheet_name=sheet_name)
            for sheet_name in workbook.sheet_names
        }
        return "xlsx", sheets

    raise ValueError("Unsupported file type. Only CSV and Excel are supported.")


def _read_csv_with_fallbacks(file_path: Path) -> pd.DataFrame:
    for encoding in ("utf-8", "utf-8-sig", "latin-1"):
        try:
            return pd.read_csv(file_path, encoding=encoding)
        except UnicodeDecodeError:
            continue

    return pd.read_csv(file_path)


def save_cleaned_dataframe(df: pd.DataFrame, output_dir: str, sheet_key: str) -> str:
    output_path = resolve_dataset_output_dir(output_dir)
    output_path.mkdir(parents=True, exist_ok=True)
    cleaned_path = output_path / f"{sheet_key}.parquet"
    df.to_parquet(cleaned_path, index=False)
    return str(cleaned_path)
