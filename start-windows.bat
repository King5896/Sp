@echo off
cd /d %~dp0
if "%BOT_API_KEY%"=="" set BOT_API_KEY=security-patrol-%RANDOM%-%RANDOM%
if "%TELEGRAM_BOT_TOKEN%"=="" set /p TELEGRAM_BOT_TOKEN=Telegram Bot Token eka paste karanna: 
if "%TELEGRAM_CHANNEL_ID%"=="" set /p TELEGRAM_CHANNEL_ID=Telegram Channel ID/username eka paste karanna (alerts ona nathnam Enter): 
set HOST=0.0.0.0
set PORT=8787
set APP_URL=http://127.0.0.1:8787
start "SECURITY PATROL Server" cmd /k "set BOT_API_KEY=%BOT_API_KEY%&& set HOST=%HOST%&& set PORT=%PORT%&& node server.js"
timeout /t 2 >nul
start "SECURITY PATROL Telegram Bot" cmd /k "set TELEGRAM_BOT_TOKEN=%TELEGRAM_BOT_TOKEN%&& set TELEGRAM_CHANNEL_ID=%TELEGRAM_CHANNEL_ID%&& set BOT_API_KEY=%BOT_API_KEY%&& set APP_URL=%APP_URL%&& node telegram-bot.js"
echo SECURITY PATROL start wenawa: http://localhost:8787
pause
