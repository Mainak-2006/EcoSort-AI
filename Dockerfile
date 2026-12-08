# Multi-stage Dockerfile for EcoSort AI
# Builds frontend, installs backend deps, copies model + samples
# Result: single image (~2.5 GB) with zero external calls at runtime
# Optimized for Fly.io (port 8080, single worker, health check on /api/health)

# ============================================================
# STAGE 1: Frontend build
# ============================================================
FROM node:22-alpine AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci --prefer-offline --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# ============================================================
# STAGE 2: Python deps (cached layer)
# ============================================================
FROM python:3.12-slim AS python-deps
WORKDIR /app/backend
# System deps for Pillow, TF, etc.
RUN apt-get update && apt-get install -y --no-install-recommends \
    libjpeg62-turbo libpng16-16 libwebp7 libopenblas0 \
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt ./
# Use pip cache mount for faster rebuilds
RUN --mount=type=cache,target=/root/.cache/pip \
    pip install --no-cache-dir -r requirements.txt

# ============================================================
# STAGE 3: Runtime image
# ============================================================
FROM python:3.12-slim AS runtime
WORKDIR /app

# Runtime system deps only
RUN apt-get update && apt-get install -y --no-install-recommends \
    libjpeg62-turbo libpng16-16 libwebp7 libopenblas0 curl \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --no-create-home --uid 1000 --shell /bin/bash appuser

# Copy Python deps from stage 2
COPY --from=python-deps /usr/local/lib/python3.12/site-packages /usr/local/lib/python3.12/site-packages
COPY --from=python-deps /usr/local/bin /usr/local/bin

# Copy backend source
COPY backend/ ./backend/
COPY ml/ ./ml/

# Copy built frontend to be served by FastAPI
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

# Ensure uploads, samples, database dirs exist with correct perms
RUN mkdir -p /app/backend/uploads /app/backend/samples /app/backend/database \
    && chown -R appuser:appuser /app

# Environment defaults (overridable at runtime via Fly secrets)
ENV ECOSORT_MODEL_DIR=/app/ml/saved_model \
    ECOSORT_UPLOAD_DIR=/app/backend/uploads \
    ECOSORT_SAMPLE_DIR=/app/backend/samples \
    ECOSORT_DB_PATH=/app/backend/database/ecosort.db \
    ECOSORT_MAX_UPLOAD_MB=8 \
    ECOSORT_FRONTEND_ORIGINS="*" \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

# Fly.io expects the app to listen on port 8080
EXPOSE 8080

# Health check for Fly.io (uses /api/health)
HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=3 \
    CMD curl -f http://localhost:8080/api/health || exit 1

USER appuser

# Start FastAPI on port 8080 (Fly.io default), single worker (Fly handles scaling)
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8080", "--workers", "1"]