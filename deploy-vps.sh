#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
if ! command -v docker >/dev/null 2>&1; then
  echo "Docker install karanawa..."
  curl -fsSL https://get.docker.com | sh
fi
if [ ! -f .env ]; then
  BOT_API_KEY=$(openssl rand -hex 24 2>/dev/null || head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n')
  cat > .env <<EOF
BOT_API_KEY=$BOT_API_KEY
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHANNEL_ID=
EOF
  echo ".env file eka haduwa. Telegram bot ona nam TELEGRAM_BOT_TOKEN danna."
fi
docker compose -f docker-compose.prod.yml up -d --build
echo "SECURITY PATROL publish una. Browser eke open karanna: http://SERVER-IP:8787"
