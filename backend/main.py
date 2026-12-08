"""EcoSort AI — FastAPI application entrypoint.

Run from the project root:

    .venv/bin/uvicorn backend.main:app --reload --port 8000
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles

from pathlib import Path

from backend.config import (
    FRONTEND_ORIGINS,
    IMAGE_URL_PREFIX,
    MAX_IMAGE_SIDE,
    MAX_UPLOAD_MB,
    SAMPLE_DIR,
    SAMPLE_URL_PREFIX,
    UPLOAD_DIR,
)
from backend.database import db
from backend.models.schemas import HealthResponse, ModelInfo
from backend.routes import classify, history, samples
from backend.services.classifier import ClassifierService
from backend.services.recommendations import all_categories_meta
from ml.preprocess import CATEGORIES

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)-7s %(name)s: %(message)s")
logger = logging.getLogger("ecosort")

SERVICE_NAME = "EcoSort AI"
SERVICE_VERSION = "1.0.0"


@asynccontextmanager
async def lifespan(app: FastAPI):
    await db.init_db_async()
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    service = ClassifierService()
    service.load()
    app.state.classifier = service

    mode = "DEMO (no trained model)" if service.is_demo else f"model {service.version}"
    logger.info("EcoSort API ready in %s mode. History DB: %s", mode, db.DB_PATH)
    yield


app = FastAPI(
    title="EcoSort AI API",
    description=(
        "AI-based waste classification into Biodegradable, Recyclable, and Non-Recyclable, "
        "with disposal recommendations and history."
    ),
    version=SERVICE_VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s: %s", request.method, request.url.path, exc)
    return JSONResponse(status_code=500, content={"detail": "Unexpected server error."})


UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
SAMPLE_DIR.mkdir(parents=True, exist_ok=True)
app.mount(IMAGE_URL_PREFIX, StaticFiles(directory=UPLOAD_DIR), name="uploads")
app.mount(SAMPLE_URL_PREFIX, StaticFiles(directory=SAMPLE_DIR), name="samples")

app.include_router(classify.router)
app.include_router(history.router)
app.include_router(samples.router)

# Core API endpoints (must be registered BEFORE catch-all)
@app.get("/api/health", response_model=HealthResponse, tags=["health"])
def api_health(request: Request) -> HealthResponse:
    """Health check for Docker, load balancers, and monitoring."""
    service: ClassifierService = request.app.state.classifier
    return HealthResponse(
        status="ok",
        service=SERVICE_NAME,
        version=SERVICE_VERSION,
        categories=CATEGORIES,
        model=ModelInfo(**service.status()).model_dump(),
        limits={"max_upload_mb": MAX_UPLOAD_MB, "max_image_side": MAX_IMAGE_SIDE},
    )


@app.get("/api/meta", tags=["health"])
def meta(request: Request) -> dict:
    """Single call the frontend uses for category cards, model status, and limits."""
    service: ClassifierService = request.app.state.classifier
    return {
        "service": {"name": SERVICE_NAME, "version": SERVICE_VERSION},
        "categories": all_categories_meta(),
        "model": ModelInfo(**service.status()).model_dump(),
        "limits": {"max_upload_mb": MAX_UPLOAD_MB, "max_image_side": MAX_IMAGE_SIDE},
        "storage": {
            "database": str(db.DB_PATH),
            "uploads": str(UPLOAD_DIR),
            "samples": str(SAMPLE_DIR),
        },
    }


# Serve built frontend (Docker copies to /app/frontend/dist) — register LAST
FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if FRONTEND_DIST.exists():
    # Mount static assets (JS, CSS, images) — no html fallback
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="assets")
    # Favicon and other root-level static files
    for static_file in ("favicon.svg", "favicon.ico", "robots.txt"):
        static_path = FRONTEND_DIST / static_file
        if static_path.exists():
            app.mount(f"/{static_file}", StaticFiles(directory=FRONTEND_DIST), name=static_file)

    # SPA fallback: serve index.html for all non-API, non-static paths
    @app.get("/{full_path:path}", include_in_schema=False)
    async def spa_fallback(full_path: str):
        # Skip API, uploads, samples, health, meta, assets, favicon
        if full_path.startswith(("api/", "uploads/", "samples/", "health", "meta", "assets/", "favicon")):
            raise HTTPException(status_code=404, detail="Not found")
        index_path = FRONTEND_DIST / "index.html"
        if index_path.exists():
            return FileResponse(index_path)
        raise HTTPException(status_code=404, detail="Frontend not built")
else:
    logger.info("Frontend dist not found at %s — running API-only mode", FRONTEND_DIST)
