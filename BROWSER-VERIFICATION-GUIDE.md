# Browser Verification Guide — EcoSort-AI Deployment

## Overview

This guide covers browser-based verification for the EcoSort-AI full-stack deployment:
- **Frontend**: Vercel (`https://<your-app>.vercel.app`)
- **Backend API**: Netlify (`https://<your-app>.netlify.app`)
- **Database**: NeonDB PostgreSQL (backed by both)

## Prerequisites

1. **Deploy both services** first (see DEPLOYMENT.md)
2. Note the deployed URLs from each platform's dashboard
3. Ensure `ECOSORT_FRONTEND_ORIGINS` includes the Vercel URL in Netlify env vars

## Verification Script

Run the browser verification script after deployment:

```bash
# Set your deployed URLs (or export as env vars)
export VERCEL_URL="https://ecosort.vercel.net"
export NETLIFY_URL="https://ecosort-netlify.netlify.app"

# Run the browser verification
node .browser-verify.mjs
```

### What It Checks

| Category | What's Verified | Expected Result |
|----------|----------------|-----------------|
| **Frontend Load** | Vercel site serves index.html | `200 OK`, title contains "EcoSort" |
| **API Health** | `GET /api/health` from frontend | `status: "ok"`, `service: "EcoSort AI"` |
| **API Meta** | `GET /api/meta` from frontend | Has `categories`, `model`, `limits` |
| **Backend Health** | Direct Netlify function call | `200 OK`, healthy response |
| **SPA Routing** | Client-side routes work (`/`, `/settings`, etc.) | No 404s from server |
| **Console Errors** | No JS errors on page load | `0` errors (or acceptable) |
| **Basic Accessibility** | Has semantic HTML | `<main>` present, labels exist |

## Manual Browser Checks

### 1. Open both URLs

```
https://your-app.vercel.app     ← Frontend
https://your-app.netlify.app    ← Backend API
```

### 2. Verify Frontend (Vercel)

- [ ] Page loads without errors
- [ ] Category cards display (Biodegradable, Recyclable, Non-Recyclable)
- [ ] Model status shows (DEMO or trained model)
- [ ] Upload window works (drag & drop or button)
- [ ] Navigation works (router-link / react-router)

### 3. Verify Backend API (Netlify)

- [ ] `GET /api/health` returns OK
- [ ] `GET /api/meta` returns category/model data
- [ ] CORS headers allow your Vercel domain
- [ ] Upload endpoint accepts images (if you have a model)

### 4. API Endpoint Tests (curl)

```bash
# Health check
curl -s https://your-app.netlify.app/api/health | jq .

# Meta
curl -s https://your-app.netlify.app/api/meta | jq .

# Upload test (if model loaded)
curl -F "file=@test.jpg" https://your-app.netlify.app/api/classify
```

### 5. Cross-Origin Verification

- Frontend (Vercel) → Backend (Netlify) CORS should pass
- Try uploading an image through the UI
- Verify the image appears in the history section

### 6. Performance Quick Check

```bash
# Core Web Vitals (requires Lighthouse CLI)
npx lighthouse https://your-app.vercel.app --output=json --save-results

# Or via browser dev tools:
# F12 → Lighthouse tab → Analyze page load
```

## Troubleshooting

### Common Issues

| Symptom | Likely Cause | Fix |
|---------|-------------|-----|
| Frontend shows "API error" | CORS misconfiguration | Add Vercel URL to Netlify `ECOSORT_FRONTEND_ORIGINS` |
| `/api/health` returns 500 | DB not initialized | Check NeonDB `DATABASE_URL` secret in Netlify |
| Images won't upload | Object storage not configured | Set R2/S3 env vars or keep local uploads |
| SPA routes return 404 | Catch-all not configured | Verify Netlify `_redirects` or `vercel.json` |
| Console: CORS error | Origin not in allowed list | Add both `http://` and `https://` variants |

### Debug Commands

```bash
# Check Netlify function logs
# (in Netlify dashboard → Site → Deploys → Logs)

# Verify DATABASE_URL is set
echo $DATABASE_URL

# Test direct PostgreSQL connection
psql "$DATABASE_URL" -c "\dt"  # list tables

# Check Netlify deploy logs for startup errors
```

## Post-Deployment Checklist

- [ ] Both Vercel and Netlify deploys complete (`✓` status)
- [ ] `DATABASE_URL` Netlify secret set with NeonDB connection string
- [ ] `ECOSORT_FRONTEND_ORIGINS` includes `https://<vercel-app>.vercel.app`
- [ ] Frontend page loads and shows category cards
- [ ] `/api/health` returns `status: "ok"`
- [ ] Upload at least one image through the UI
- [ ] History page shows classification records
- [ ] No critical console errors (F12 → Console)
- [ ] Lighthouse score > 80 for performance/accessibility

## Browser Automation (Optional)

For CI/CD integration, you can use Playwright or the browser toolkit:

```bash
# Install Playwright deps
npx playwright install

# Create test file: tests/e2e/basic.test.ts
import { test, expect } from '@playwright/test'

test('EcoSort AI smoke test', async ({ page }) => {
  await page.goto('https://your-app.vercel.app')
  await expect(page).toHaveTitle(/EcoSort/)
  await page.click('text=Classify')
  // ... more assertions
})
```

Run: `npx playwright test`