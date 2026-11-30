# SECURITY PATROL — ලේසි ආරම්භය

## Login විදිහ

- **Super Admin** — username + password
- **Officer in Charge** — username එක විතරයි
- **Security Officer** — username එක විතරයි

## 1. Telegram Bot එක හදන්න

1. Telegram app එක open කරන්න.
2. **@BotFather** search කරලා open කරන්න.
3. `/newbot` යවන්න.
4. Bot එකට නමක් දෙන්න. උදා: `Security Patrol Bot`
5. Username එකක් දෙන්න. උදා: `security_patrol_bot`
6. BotFather දෙන **token** එක copy කරගන්න.

Token එක chat වලට එවන්න එපා. ඔබේ computer එකේ විතරක් දාන්න.

## 2. App එක start කරන්න

### Windows

`start-windows.bat` double-click කරන්න. Token එක අහුවොත් paste කරන්න.

### Linux

```bash
chmod +x start-linux.sh
./start-linux.sh
```

Token එක අහුවොත් paste කරන්න.

## 3. Browser එකේ open කරන්න / link එක share කරන්න

ඔබේ computer එකේ:

```text
http://localhost:8787
```

අනිත් අයට private network එකෙන් දෙන්න:

```text
http://ඔබේ-computer-IP:8787
```

උදා: `http://192.168.1.50:8787`

Cloud server එකක නම් `http://SERVER-IP:8787` link එක share කරන්න.

## 4. Super Admin හදන්න

පළවෙනි වතාවට app එක open කළාම ඔබේ Super Admin username/password එක හදන්න. මේ package එකේ password එකක් දාලා නෑ.

Hilton / Team Village patrol locations ටික first run එකේදී auto add වෙනවා. ඕන නම් **Patrol Locations** වලින් edit/remove කරන්න පුළුවන්.

Officer in Charge සහ Security Officer ලට දෙන්න ඕනේ username එක විතරයි. Incident report එකට photo එකක් දාන්නත් පුළුවන්.

Patrol location එකක් add කරන විට නම සහ Google Maps link එක දාන්න. App එක link එකෙන් GPS coordinates කියවලා save කරනවා. Main location එකක් යටතේ sub-location දාන්න පුළුවන්. Patrol එක Security Officer කෙනෙක් **Start My Patrol** වලින් පටන් ගන්නවා. Checkpoint එකට ගියාම **Verify Location** (GPS මීටර් 5ක් ඇතුළත) හෝ **Submit Arrival** භාවිතා කරන්න. Officer in Charge සහ Super Admin ලට patrol බලන්න විතරයි පුළුවන්.

## 5. User කෙනෙක් Telegram එකට link කරන්න

1. Web app එකේ **User Accounts** යන්න.
2. User ගේ account එකට **Telegram Code** click කරන්න.
3. ලැබෙන 6-digit code එක user ට දෙන්න.
4. User Telegram bot එක open කරලා යවන්න:

```text
/link 123456
```

## Channel alerts

Bot එකෙන් channel එකට alerts යවන්න:

1. Bot එක ඔබේ Telegram channel එකට **Admin** කරන්න.
2. Start script එක run කරන විට Channel ID/username එක දෙන්න. Public channel එකක් නම් `@channelusername` භාවිතා කරන්න පුළුවන්.
3. Bot එකට `/testchannel` යවලා test කරන්න.

Incident reports channel එකට auto යවනවා.

## Bot commands

- `/mypatrols`
- `/locations`
- `/report Title | description`
- `/testchannel`
