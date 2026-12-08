#!/usr/bin/env bash
# Deploy frontend to Cloudflare Pages
# Usage: ./deploy-frontend.sh [API_URL]

set -euo pipefail

API_URL="${1:-https://ecosort-ai.fly.dev}"
PROJECT_NAME="ecosort-ai-frontend"

echo "Building frontend with API_URL=$API_URL"

cd "$(dirname "$0")/frontend"

# Build with production API URL
VITE_API_URL="$API_URL" npm run build

echo "Deploying to Cloudflare Pages..."
# Requires: wrangler (npm install -g wrangler) or use Cloudflare dashboard
# Option 1: wrangler
# npx wrangler pages deploy dist --project-name="$PROJECT_NAME"

# Option 2: GitHub Actions (recommended - connects repo to Cloudflare Pages)
echo ""
echo "Build complete. Output in frontend/dist/"
echo ""
echo "To deploy via Cloudflare dashboard:"
echo "  1. Go to Cloudflare Pages > Create a project > Connect to Git"
echo "  2. Select this repo, set build command: cd frontend && npm run build"
echo "  3. Set output directory: frontend/dist"
echo "  4. Add environment variable: VITE_API_URL=$API_URL"
echo ""
echo "Or deploy via wrangler:"
echo "  npx wrangler pages deploy dist --project-name=$PROJECT_NAME"