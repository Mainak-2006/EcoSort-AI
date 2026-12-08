"""Netlify Function — EcoSort AI Backend

Netlify Python Functions runtime expects a `handler(event, context)` function,
or an `app` object that it auto-detects. This file exports both for maximum compatibility.

Local test:  uvicorn .netlify.functions.backend:app --host 0.0.0.0 --port 8000
"""

import os
import logging
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from backend.config import FRONTEND_ORIGINS
from backend.database import db
from backend.routes import classify, history, samples
from backend.services.classifier import ClassifierService
from backend.services.recommendations import all_categories_meta
from ml.preprocess import CATEGORIES

logger = logging.getLogger("ecosort-netlify")

# ---------------------------------------------------------------------------
# FastAPI app
# ---------------------------------------------------------------------------

app = FastAPI(title="EcoSort AI API", version="1.0.0")

# CORS from environment
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip()
        for origin in os.getenv(
            "ECOSORT_FRONTEND_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173",
        ).split(",")
        if origin.strip()
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Startup: initialize DB and load model
# ---------------------------------------------------------------------------
import asyncio
from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize database and load ML model on startup."""
    await db.init_db_async()
    UPLOAD_DIR = Path(__file__).resolve().parent.parent.parent / "backend" / "uploads"
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    service = ClassifierService()
    service.load()
    app.state.classifier = service
    mode = "DEMO (no trained model)" if service.is_demo else f"model {service.version}"
    logger.info("EcoSort API ready in %s mode. DB: %s", mode, db.DB_PATH)

# Apply lifespan to the app
app = FastAPI(title="EcoSort AI API", version="1.0.0", lifespan=lifespan)


# ---------------------------------------------------------------------------
# Mount static uploads directory (local filesystem on Netlify)
# ---------------------------------------------------------------------------
UPLOAD_DIR = Path(__file__).resolve().parent.parent.parent / "backend" / "uploads"
SAMPLE_DIR = Path(__file__).resolve().parent.parent.parent / "backend" / "samples"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
SAMPLE_DIR.mkdir(parents=True, exist_ok=True)

app.mount("/uploads", __import__("fastapi.staticfiles", fromlist=["StaticFiles"]).StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")
app.mount("/samples", __import__("fastapi.staticfiles", fromlist=["StaticFiles"]).StaticFiles(directory=str(SAMPLE_DIR)), name="samples")


# ---------------------------------------------------------------------------
# Include API routers
# ---------------------------------------------------------------------------
app.include_router(classify.router)
app.include_router(history.router)
app.include_router(samples.router)


# ---------------------------------------------------------------------------
# Health check
# ---------------------------------------------------------------------------
@app.get("/api/health", tags=["health"])
def api_health():
    """Health check for Docker, load balancers, and monitoring."""
    service = app.state.classifier
    from backend.models.schemas import HealthResponse, ModelInfo
    return {
        "status": "ok",
        "service": "EcoSort AI",
        "version": "1.0.0",
        "categories": CATEGORIES,
        "model": ModelInfo(**service.status()).model_dump(),
        "limits": {"max_upload_mb": 8, "max_image_side": 8000},
    }


# ---------------------------------------------------------------------------
# Meta endpoint
# ---------------------------------------------------------------------------
@app.get("/api/meta", tags=["health"])
def meta():
    """Category cards, model status, and limits — single call for frontend."""
    service = app.state.classifier
    from backend.models.schemas import ModelInfo
    return {
        "service": {"name": "EcoSort AI", "version": "1.0.0"},
        "categories": all_categories_meta(),
        "model": ModelInfo(**service.status()).model_dump(),
        "limits": {"max_upload_mb": 8, "max_image_side": 8000},
        "storage": {
            "database": str(db.DB_PATH),
            "uploads": str(UPLOAD_DIR),
            "samples": str(SAMPLE_DIR),
        },
    }


# ---------------------------------------------------------------------------
# Catch-all: non-API paths fallback to Vercel frontend
# ---------------------------------------------------------------------------
@app.get("/{full_path:path}", include_in_schema=False)
def spa_fallback(full_path: str):
    """Serve the built Vercel frontend for non-API routes.

    Netlify Functions handle /api/*; this fallback serves index.html
    for all other paths so the Vercel frontend can do client-side routing.
    """
    # Skip API routes — Netlify functions handle /api/*
    if full_path.startswith("api/"):
        return JSONResponse(status_code=404, content={"detail": "Not found"})
    # Serve the built frontend index.html
    dist_index = str(Path(__file__).resolve().parent.parent.parent / "frontend" / "dist" / "index.html")
    try:
        return Path(dist_index).read_text()
    except FileNotFoundError:
        return JSONResponse(status_code=404, content={"detail": "Frontend not built"})