from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path


def _load_env_file() -> None:
    candidate_paths = [
        Path.cwd() / ".env",
        Path(__file__).resolve().parents[2] / ".env",
        Path(__file__).resolve().parents[1] / ".env",
    ]

    for candidate in candidate_paths:
        if not candidate.exists():
            continue

        for line in candidate.read_text(encoding="utf-8").splitlines():
            stripped = line.strip()
            if not stripped or stripped.startswith("#"):
                continue

            if stripped.startswith("export "):
                stripped = stripped[len("export ") :]

            key, separator, value = stripped.partition("=")
            if not separator:
                continue

            key = key.strip()
            value = value.strip()
            if value and value[0] == value[-1] and value[0] in {'"', "'"}:
                value = value[1:-1]

            os.environ.setdefault(key, value)
        break


def _parse_origins(value: str) -> tuple[str, ...]:
    return tuple(origin.strip() for origin in value.split(",") if origin.strip())


def _collect_cors_origins() -> tuple[str, ...]:
    values: list[str] = []
    render_external_hostname = os.getenv("RENDER_EXTERNAL_HOSTNAME", "").strip()
    render_external_origin = os.getenv("RENDER_EXTERNAL_URL", "").strip() or (
        f"https://{render_external_hostname}" if render_external_hostname else ""
    )

    for candidate in (
        os.getenv("PYTHON_SERVICE_ALLOW_ORIGINS", ""),
        os.getenv("FRONTEND_ORIGIN", ""),
        render_external_origin,
    ):
        values.extend(_parse_origins(candidate))

    deduped: list[str] = []
    for value in values:
        if value not in deduped:
            deduped.append(value)

    return tuple(deduped)


@dataclass(frozen=True)
class Settings:
    repo_root: Path
    storage_root: Path
    uploads_root: Path
    datasets_root: Path
    cors_origins: tuple[str, ...]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    _load_env_file()

    repo_root = Path(__file__).resolve().parents[2]
    default_storage_root = repo_root / "backend" / "storage"
    storage_root = Path(os.getenv("STORAGE_ROOT", default_storage_root)).resolve()
    uploads_root = Path(os.getenv("UPLOADS_ROOT", storage_root / "uploads")).resolve()
    datasets_root = Path(os.getenv("DATASETS_ROOT", storage_root / "datasets")).resolve()
    cors_origins = _collect_cors_origins()

    return Settings(
        repo_root=repo_root,
        storage_root=storage_root,
        uploads_root=uploads_root,
        datasets_root=datasets_root,
        cors_origins=cors_origins,
    )


def clear_settings_cache() -> None:
    get_settings.cache_clear()
