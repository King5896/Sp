# Cloud Server එකට Publish කරන විදිහ

## ඕන දේවල්

- Cloud VPS server එකක් (Ubuntu recommended)
- Server IP address එක
- Server එකට login වෙන්න පුළුවන්කම

## Steps

1. VPS එකට `security-patrol-deployable.zip` upload කරන්න.
2. Zip එක extract කරන්න.
3. Folder එක ඇතුළේ run කරන්න:

```bash
chmod +x deploy-vps.sh
./deploy-vps.sh
```

4. Firewall එකේ port `8787` open කරන්න.
5. Browser එකේ open කරන්න:

```text
http://SERVER-IP:8787
```

උදා: `http://203.0.113.10:8787`

6. පළවෙනි වතාවට Super Admin account එක හදන්න.
7. Officer accounts හදලා username එක දෙන්න. Super Admin ට විතරයි password එකක් තියෙන්නේ.

## Telegram Bot එකත් ඕන නම්

`.env` file එකේ මේවා දාන්න:

```text
TELEGRAM_BOT_TOKEN=your-bot-token
TELEGRAM_CHANNEL_ID=@yourchannel
```

පස්සේ run කරන්න:

```bash
docker compose -f docker-compose.prod.yml --profile bot up -d --build
```

## Backup

Data තියෙන්නේ `data/db.json` එකේ. ඒ file එක regularly backup කරන්න.

## Security note

Public internet එකට දානවා නම් domain එකක් සහ HTTPS පස්සේ add කරන එක හොඳයි. Admin password එක කාටවත් දෙන්න එපා.
