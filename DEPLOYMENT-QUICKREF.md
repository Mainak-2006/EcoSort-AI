# EcoSort-AI Deployment Quick Reference

## Stack Summary

| Layer | Service | URL Pattern |
|-------|---------|-------------|
| **Frontend** | Vercel | `https://<project>.vercel.app` |
| **Backend API** | Netlify (Free) | `https://<site>.netlify.app` |
| **Database** | NeonDB PostgreSQL | Cloud-hosted, `postgresql://` URL |
| **Local/Docker** | SQLite | `backend/database/ecosort.db` |

## Environment Variables

### Netlify Dashboard → Site settings → Build & deploy → Environment variables

| Variable | Value | Required |
|----------|-------|----------|
| `DATABASE_URL` | `postgresql+asyncpg://ep-xxx.neon.tech/dbname?sslmode=require` | ✅ |
| `ECOSORT_FRONTEND_ORIGINS` | `https://<vercel-app>.vercel.app` | ✅ |
| `ECOSORT_MAX_UPLOAD_MB` | `8` (optional) | ❌ |
| `ECOSORT_MODEL_DIR` | `/app/ml/saved_model` (optional) | ❌ |

### Vercel Dashboard → Settings → Environment Variables

| Variable | Value | Required |
|----------|-------|----------|
| `VITE_API_URL` | `https://<netlify-app>.netlify.app` | ✅ |

### .env.production-example (reference)

```env
DATABASE_URL=postgresql+asyncpg://ep-xxx.neon.tech/dbname?sslmode=require
ECOSORT_FRONTEND_ORIGINS=https://your-app.vercel.app
ECOSORT_MAX_UPLOAD_MB=8
ECOSORT_MODEL_DIR=/app/ml/saved_model
```

## Deploy Commands

### Netlify (Backend)

```bash
# 1. Push to GitHub
git push origin main

# 2. Or deploy via CLI
netlify deploy --prod

# 3. Or via GitHub integration:
#   - Connect repo to Netlify
#   - Set build command: `python -m pip install -r requirements.txt`
#   - Set env vars in Dashboard
```

### Vercel (Frontend)

```bash
# 1. Push to GitHub
git push origin main

# 2. Or deploy via CLI
vercel

# 3. Or via GitHub integration (recommended):
#   - Import repo in Vercel dashboard
#   - Framework: Vite
#   - Build: `npm run build`
#   - Output: `dist`
#   - Set VITE_API_URL env var
```

## Post-Deploy Verification

```bash
# 1. Check health endpoints
curl -s https://<netlify-app>.netlify.app/api/health | jq .
curl -s https://<vercel-app>.vercel.app/api/meta | jq .

# 2. Verify CORS works
#    Frontend should load without console CORS errors

# 3. Test image upload through the UI

# 4. Check browser verification guide
open BROWSER-VERIFICATION-GUIDE.md
```

## Rollback

- **Netlify**: Dashboard → Deploys → Select previous deploy → "Restore"
- **Vercel**: Dashboard → Deploy → "Cancel deployment" or "Rollback"

## DNS & Custom Domains (Optional)

- Netlify: Add custom domain in Dashboard → Domain settings
- Vercel: Add custom domain in Project Settings → Domains
- Both support HTTPS via Let's Encrypt (free)