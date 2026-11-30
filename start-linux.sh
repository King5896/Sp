#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
if [ -z "$BOT_API_KEY" ]; then
  BOT_API_KEY=$(openssl rand -hex 16 2>/dev/null || head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n')
  export BOT_API_KEY
fi
if [ -z "$TELEGRAM_BOT_TOKEN" ]; then
  read -p "Telegram Bot Token eka paste karanna: " TELEGRAM_BOT_TOKEN
  export TELEGRAM_BOT_TOKEN
fi
if [ -z "$TELEGRAM_CHANNEL_ID" ]; then
  read -p "Telegram Channel ID/username eka paste karanna (alerts ona nathnam Enter): " TELEGRAM_CHANNEL_ID
  export TELEGRAM_CHANNEL_ID
fi
export HOST=${HOST:-0.0.0.0}
export PORT=${PORT:-8787}
export APP_URL=${APP_URL:-http://127.0.0.1:8787}
echo "SECURITY PATROL start wenawa: http://localhost:8787"
node server.js &
SERVER_PID=$!
sleep 2
node telegram-bot.js &
BOT_PID=$!
trap "kill $SERVER_PID $BOT_PID" INT TERM
wait
