# SECURITY PATROL Officer Management — Deployable Version

This version runs on your own computer/server/private network. Share the server link with your team so they can open it from their phones or computers and sign in.

Roles:

- **Super Admin** — signs in with username + password.
- **Officer in Charge** — signs in with username only.
- **Security Officer** — signs in with username only.

## Run with Node.js

1. Install Node.js 18 or newer.
2. Open a terminal in this folder.
3. Run:

```bash
npm start
```

4. On the same computer, open:

```text
http://localhost:8787
```

5. On other devices in the same private network, open:

```text
http://YOUR-COMPUTER-IP:8787
```

Example: `http://192.168.1.50:8787`

On a cloud server, share `http://SERVER-IP:8787` (add a domain + HTTPS later for public use).

## Run with Docker

```bash
docker compose up -d --build
```

Then open `http://YOUR-COMPUTER-IP:8787`.

## First setup

The first time you open the app, create the Super Admin account with your own username and password. No password is included in this package.

The Hilton/Team Village patrol locations are added automatically on first run. You can edit or remove them in **Patrol Locations**.

After setup:

- Add Officers in Charge.
- Add officers.
- Create login accounts in **User Accounts**, or tick “Create login account” when adding an officer/Officer in Charge.
- Give each Officer in Charge / Security Officer their username. They do not need a password.
- Only Super Admin accounts use a password. Reset a Super Admin password in **User Accounts** if needed.
- Incident reports can include a photo from the phone camera/gallery.
- Patrol locations can be added with a name + pasted Google Maps link. The app reads the GPS coordinates from the link and saves the shared link; editing the link re-reads the coordinates.
- Locations can be Main Locations or Sub-Locations under a main location. Deleting a main location promotes its sub-locations to main locations.
- Patrols are real-time and officer-run: a Security Officer starts **Start My Patrol**, chooses checkpoint locations, then uses **Verify Location** (GPS must be within 5 m) or **Submit Arrival** at each checkpoint. Officers in Charge and Super Admins watch patrols only.

## Data

All data is saved in:

```text
data/db.json
```

Back up this file regularly.

## Telegram Bot

1. Open Telegram and message **@BotFather**.
2. Send `/newbot`, choose a name and username, and copy the bot token.
3. Set the same `BOT_API_KEY` for the web server and bot. Example:

```bash
BOT_API_KEY=change-this-bot-key npm start
```

4. In another terminal, run the bot:

```bash
TELEGRAM_BOT_TOKEN=your-bot-token BOT_API_KEY=change-this-bot-key npm run bot
```

Docker alternative:

```bash
TELEGRAM_BOT_TOKEN=your-bot-token BOT_API_KEY=change-this-bot-key docker compose --profile bot up -d --build
```

5. In the web app, go to **User Accounts**, click **Telegram Code** for a user, and give them the 6-digit code.
6. The user opens your Telegram bot and sends:

```text
/link 123456
```

Bot commands:

- `/mypatrols` — view recent patrols
- `/locations` — view patrol locations
- `/report Title | description` — report an incident
- `/testchannel` — test the Telegram channel alert

## Notes

- Keep this on a private network or behind a VPN/reverse proxy with HTTPS if accessed from outside.
- Do not share the Super Admin password.
- Super Admin passwords are stored as salted hashes, not plain text.
- Because Officer in Charge and Security Officer accounts use username only, use clear unique usernames and deactivate accounts that should no longer sign in.
