from __future__ import annotations

import pytest

from app.config import clear_settings_cache


@pytest.fixture
def storage_roots(tmp_path, monkeypatch):
    uploads_root = tmp_path / "storage" / "uploads"
    datasets_root = tmp_path / "storage" / "datasets"

    monkeypatch.setenv("UPLOADS_ROOT", str(uploads_root))
    monkeypatch.setenv("DATASETS_ROOT", str(datasets_root))
    monkeypatch.delenv("STORAGE_ROOT", raising=False)

    clear_settings_cache()
    uploads_root.mkdir(parents=True, exist_ok=True)
    datasets_root.mkdir(parents=True, exist_ok=True)

    yield {
        "uploads_root": uploads_root,
        "datasets_root": datasets_root,
    }

    clear_settings_cache()
