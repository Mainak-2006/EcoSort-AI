#!/usr/bin/env bash
# Deploy backend to Fly.io
# Usage: ./deploy-backend.sh

set -euo pipefail

APP_NAME="ecosort-ai"

echo "Deploying backend to Fly.io..."

# Check if fly.toml exists
if [[ ! -f "fly.toml" ]]; then
    echo "fly.toml not found. Run 'fly launch' first."
    exit 1
fi

# Build and deploy
fly deploy --app "$APP_NAME"

echo ""
echo "Deployment complete!"
echo "API URL: https://$APP_NAME.fly.dev"
echo "Health check: https://$APP_NAME.fly.dev/api/health"
echo ""
echo "To set secrets (run once after first deploy):"
echo "  fly secrets set DATABASE_URL='postgresql+asyncpg://...' --app $APP_NAME"
echo "  fly secrets set R2_ACCOUNT_ID='...' R2_ACCESS_KEY_ID='...' R2_SECRET_ACCESS_KEY='...' R2_BUCKET='...' R2_PUBLIC_URL='https://pub-xxx.r2.dev' --app $APP_NAME"
echo "  fly secrets set ECOSORT_FRONTEND_ORIGINS='https://your-frontend.pages.dev' --app $APP_NAME"
echo ""
echo "To view logs:"
echo "  fly logs --app $APP_NAME"
echo ""
echo "To SSH into the machine:"
echo "  fly ssh console --app $APP_NAME"