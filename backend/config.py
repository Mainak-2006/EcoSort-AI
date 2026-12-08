"""Runtime configuration for the EcoSort AI API.

Everything is overridable with environment variables so the same code runs
locally, in Docker, or behind a reverse proxy without edits.

Local dev:  SQLite (default, no extra config)
Production: PostgreSQL via DATABASE_URL, R2/S3 via R2_* env vars
"""

from __future__ import annotations

import os
from pathlib import Path
from urllib.parse import urlparse

from dotenv import load_dotenv

# Load .env if present (local dev)
load_dotenv()

BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BACKEND_DIR.parent


def _env_path(name: str, default: Path) -> Path:
    value = os.getenv(name)
    return Path(value).expanduser().resolve() if value else default


# ---------------------------------------------------------------------------
# Model
# ---------------------------------------------------------------------------
MODEL_DIR = _env_path("ECOSORT_MODEL_DIR", PROJECT_ROOT / "ml" / "saved_model")
MODEL_PATH = MODEL_DIR / "waste_classifier.keras"
LABELS_PATH = MODEL_DIR / "labels.json"
METRICS_PATH = MODEL_DIR / "metrics.json"

# ---------------------------------------------------------------------------
# Database: SQLite (local) or PostgreSQL (production via DATABASE_URL)
# ---------------------------------------------------------------------------
DATABASE_URL = os.getenv("DATABASE_URL")  # e.g. postgresql+asyncpg://user:pass@host/db

# Always define DB_PATH (used by db.py for SQLite fallback)
DB_PATH = _env_path("ECOSORT_DB_PATH", BACKEND_DIR / "database" / "ecosort.db")

if DATABASE_URL:
    # Production: parse Postgres DSN
    parsed = urlparse(DATABASE_URL)
    DB_HOST = parsed.hostname
    DB_PORT = parsed.port or 5432
    DB_NAME = parsed.path.lstrip("/")
    DB_USER = parsed.username
    DB_PASSWORD = parsed.password
    DB_POOL_SIZE = int(os.getenv("DB_POOL_SIZE", "5"))
    DB_MAX_OVERFLOW = int(os.getenv("DB_MAX_OVERFLOW", "10"))
    USE_POSTGRES = True
else:
    # Local dev: SQLite file
    USE_POSTGRES = False

# ---------------------------------------------------------------------------
# Object Storage: Local filesystem (local) or S3-compatible (production)
# Supports: Cloudflare R2, AWS S3, Neon S3, MinIO, etc.
# ---------------------------------------------------------------------------
S3_ENDPOINT = os.getenv("AWS_ENDPOINT_URL_S3")  # e.g. https://xxx.storage.region.neon.tech
S3_ACCESS_KEY_ID = os.getenv("AWS_ACCESS_KEY_ID")
S3_SECRET_ACCESS_KEY = os.getenv("AWS_SECRET_ACCESS_KEY")
S3_REGION = os.getenv("AWS_REGION", "us-east-1")
S3_BUCKET = os.getenv("AWS_BUCKET")  # or S3_BUCKET
S3_PUBLIC_URL = os.getenv("AWS_PUBLIC_URL")  # public URL for the bucket (optional)

# Legacy R2 support (backward compatibility)
R2_ACCOUNT_ID = os.getenv("R2_ACCOUNT_ID")
R2_ACCESS_KEY_ID = os.getenv("R2_ACCESS_KEY_ID")
R2_SECRET_ACCESS_KEY = os.getenv("R2_SECRET_ACCESS_KEY")
R2_BUCKET = os.getenv("R2_BUCKET")
R2_PUBLIC_URL = os.getenv("R2_PUBLIC_URL")

# Prefer S3_* if set, fall back to R2_*
USE_S3 = bool(S3_ENDPOINT and S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY and S3_BUCKET)
USE_R2 = (not USE_S3) and bool(R2_ACCOUNT_ID and R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY and R2_BUCKET)

# Unified accessors
OBJECT_STORAGE_ENDPOINT = S3_ENDPOINT or (f"https://{R2_ACCOUNT_ID}.r2.cloudflarestorage.com" if R2_ACCOUNT_ID else None)
OBJECT_STORAGE_ACCESS_KEY = S3_ACCESS_KEY_ID or R2_ACCESS_KEY_ID
OBJECT_STORAGE_SECRET_KEY = S3_SECRET_ACCESS_KEY or R2_SECRET_ACCESS_KEY
OBJECT_STORAGE_BUCKET = S3_BUCKET or R2_BUCKET
OBJECT_STORAGE_PUBLIC_URL = S3_PUBLIC_URL or R2_PUBLIC_URL
OBJECT_STORAGE_REGION = S3_REGION
USE_OBJECT_STORAGE = USE_S3 or USE_R2

# Local fallback directories
UPLOAD_DIR = _env_path("ECOSORT_UPLOAD_DIR", BACKEND_DIR / "uploads")
SAMPLE_DIR = _env_path("ECOSORT_SAMPLE_DIR", BACKEND_DIR / "samples")

# ---------------------------------------------------------------------------
# App limits
# ---------------------------------------------------------------------------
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


def get_upload_url(filename: str) -> str:
    """Return the public URL for an uploaded file."""
    if USE_OBJECT_STORAGE and OBJECT_STORAGE_PUBLIC_URL:
        return f"{OBJECT_STORAGE_PUBLIC_URL.rstrip('/')}/{filename}"
    return f"{IMAGE_URL_PREFIX}/{filename}"


def get_sample_url(filename: str) -> str:
    """Return the public URL for a sample image."""
    if USE_OBJECT_STORAGE and OBJECT_STORAGE_PUBLIC_URL:
        return f"{OBJECT_STORAGE_PUBLIC_URL.rstrip('/')}/samples/{filename}"
    return f"{SAMPLE_URL_PREFIX}/{filename}"