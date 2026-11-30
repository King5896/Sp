#!/usr/bin/env bash
set -e
APP_DIR=/opt/security-patrol
sudo mkdir -p "$APP_DIR"
sudo cp -r . "$APP_DIR/"
cd "$APP_DIR"
if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
if [ ! -f .env ]; then
  BOT_API_KEY=$(openssl rand -hex 24)
  sudo tee .env >/dev/null <<EOF
BOT_API_KEY=$BOT_API_KEY
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHANNEL_ID=
EOF
fi
sudo tee /etc/systemd/system/security-patrol.service >/dev/null <<EOF
[Unit]
Description=SECURITY PATROL
After=network.target

[Service]
WorkingDirectory=$APP_DIR
EnvironmentFile=$APP_DIR/.env
Environment=HOST=0.0.0.0
Environment=PORT=8787
ExecStart=/usr/bin/node server.js
Restart=always
User=root

[Install]
WantedBy=multi-user.target
EOF
sudo systemctl daemon-reload
sudo systemctl enable security-patrol
sudo systemctl restart security-patrol
echo "SECURITY PATROL run wenawa. Browser eke open karanna: http://VM-EXTERNAL-IP:8787"
