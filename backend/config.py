"""Runtime configuration for the EcoSort AI API.

Everything is overridable with environment variables so the same code runs
 locally, in Docker, or behind a reverse proxy without edits.
"""

from __future__ import annotations

import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BACKEND_DIR.parent


def _env_path(name: str, default: Path) -> Path:
    value = os.getenv(name)
    return Path(value).expanduser().resolve() if value else default


MODEL_DIR = _env_path("ECOSORT_MODEL_DIR", PROJECT_ROOT / "ml" / "saved_model")
MODEL_PATH = MODEL_DIR / "waste_classifier.keras"
LABELS_PATH = MODEL_DIR / "labels.json"
METRICS_PATH = MODEL_DIR / "metrics.json"

UPLOAD_DIR = _env_path("ECOSORT_UPLOAD_DIR", BACKEND_DIR / "uploads")
SAMPLE_DIR = _env_path("ECOSORT_SAMPLE_DIR", BACKEND_DIR / "samples")
DB_PATH = _env_path("ECOSORT_DB_PATH", BACKEND_DIR / "database" / "ecosort.db")

MAX_UPLOAD_MB = int(os.getenv("ECOSORT_MAX_UPLOAD_MB", "8"))
MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024
MAX_IMAGE_SIDE = 8000  # reject absurd dimensions before decoding pixels

ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp", "image/jpg"}
ALLOWED_PIL_FORMATS = {"JPEG", "PNG", "WEBP"}

FRONTEND_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "ECOSORT_FRONTEND_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173",
    ).split(",")
    if origin.strip()
]

IMAGE_URL_PREFIX = "/uploads"
SAMPLE_URL_PREFIX = "/samples"
API_PREFIX = "/api"
