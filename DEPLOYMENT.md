# Deployment (Render backend + Vercel frontend + Neon)

This repo can run locally with **SQLite + local files**. Production uses **Neon Postgres** for the database and **S3-compatible object storage** (e.g. **Neon S3 storage** or any S3-compatible provider) for uploaded images/samples URLs.

## Architecture

| Piece | Service (recommended) | Notes |
|-------|----------------------|--------|
| Frontend | **Vercel** | Vite build in `frontend/`, set `VITE_API_URL` to backend URL |
| Backend API | **Render Web Service (Docker)** | Uses `Dockerfile`; listens on `PORT` |
| Database | **Neon (Postgres)** | `DATABASE_URL` with `postgresql+asyncpg://...` |
| Object storage | **S3-compatible** (Neon S3 / R2 / S3) | Optional but recommended on Render (ephemeral disk) |

Local/dev: no `DATABASE_URL` → SQLite (`backend/database/ecosort.db`). No S3 env vars → uploads under `backend/uploads`, served from the API.

---

## 1) Neon Postgres

1. Create a Neon project + database.
2. Copy the connection string and set as `DATABASE_URL` in Render (and locally only if testing):
   - Recommended: `postgresql+asyncpg://USER:PASSWORD@HOST/DBNAME?sslmode=require`
3. On first backend start, tables are created automatically (`backend/database/db.py` via `init_db_async`).

If you need to migrate existing local SQLite rows: run `migrate_sqlite_to_pg.py` against Neon (see script help). Images in local `backend/uploads/` must be moved to your S3 bucket separately if you want them in production.

---

## 2) Object storage (S3-compatible) — production

The backend uses **S3-compatible** env vars in `backend/config.py`:

| Env var | Purpose |
|---------|---------|
| `AWS_ENDPOINT_URL_S3` | S3 endpoint URL (your Neon S3 / R2 / S3 endpoint) |
| `AWS_ACCESS_KEY_ID` | Access key |
| `AWS_SECRET_ACCESS_KEY` | Secret key |
| `AWS_REGION` | Region (default `us-east-1` if unset) |
| `AWS_BUCKET` | Bucket name |
| `AWS_PUBLIC_URL` | Public base URL for reading objects (e.g. bucket public URL/CDN) |

If **all** of endpoint, key, secret, bucket are set, uploads are stored in the bucket and URLs are built from `AWS_PUBLIC_URL`.  
If not set, files go to local disk (`backend/uploads`) — **not durable on Render free**.

**Neon S3 storage:** configure the endpoint/credentials/bucket/public URL values exactly as Neon/S3-compatible provider documents, then map them into the variables above.

> Note: sample images in `backend/samples/` are served from disk in the API today. Ensure they exist in the container image (they are in the repo) or copy them to the bucket and adjust code if you want fully object-backed samples later.

---

## 3) Backend on Render (Docker Web Service)

1. Create a **Web Service** from this repo, **Runtime: Docker** (Dockerfile at repo root).
2. **Instance type:** Free (expect cold starts; TensorFlow image is large).
3. **Health check path:** `/api/health`
4. Set environment variables (Render dashboard → Environment):

**Required (typical):**
- `DATABASE_URL=postgresql+asyncpg://...`
- `ECOSORT_FRONTEND_ORIGINS=https://YOUR_VERCEL_APP.vercel.app` (comma-separated if multiple)

**If using S3-compatible storage:**
- `AWS_ENDPOINT_URL_S3=...`
- `AWS_ACCESS_KEY_ID=...`
- `AWS_SECRET_ACCESS_KEY=...`
- `AWS_REGION=...` (if required by provider)
- `AWS_BUCKET=...`
- `AWS_PUBLIC_URL=...`

**Optional:**
- `ECOSORT_MAX_UPLOAD_MB=8` (default 8)
- `ECOSORT_MODEL_DIR=/app/ml/saved_model` (default in Dockerfile)

5. Deploy. Check:
- `https://<render-service>.onrender.com/api/health`
- `https://<render-service>.onrender.com/api/meta`

**Model note:** if `ml/saved_model/` is not committed in git, the API runs in **demo mode** (no trained weights in the image). To serve real predictions you must bake the model into the image at build time (commit it or download in Docker build) or mount/download it at startup from your own storage.

**Port:** the Dockerfile uses `PORT` when set (Render sets it automatically). No manual port config needed beyond the service being a web service.

---

## 4) Frontend on Vercel

1. Import the GitHub repo in Vercel.
2. **Root Directory:** `frontend`
3. Framework: **Vite** (or auto-detect). Build: `npm run build`, Output: `dist`.
4. Environment variable (build-time):
   - `VITE_API_URL=https://<your-render-service>.onrender.com` (no trailing slash)
5. Deploy. Then set `ECOSORT_FRONTEND_ORIGINS` on Render to your Vercel URL(s) and redeploy/restart the backend if you change it.

---

## 5) Quick verification checklist

- [ ] `GET /api/health` returns `status ok` and model info (demo or real)
- [ ] `GET /api/meta` returns categories and limits
- [ ] Frontend loads on Vercel and calls Render API (no CORS errors in browser console)
- [ ] Upload a test image; with S3 configured the returned `image_url` points to `AWS_PUBLIC_URL/...`; without it, points to backend `/uploads/...` (ephemeral on Render)

---

## 6) Local development (unchanged)

```bash
# Backend
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --port 8000

# Frontend
cd frontend && npm install && npm run dev
```

No `DATABASE_URL`, no S3 vars needed for local SQLite + local files.
