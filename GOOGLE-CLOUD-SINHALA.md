# Google Cloud එකේ SECURITY PATROL Publish කරන විදිහ

## 1. VM එක හදන්න

Google Cloud Console එකේ:

1. **Compute Engine → VM instances → Create instance**
2. Name: `security-patrol`
3. Region: `us-central1` (Always Free සඳහා US region එකක්)
4. Machine type: **E2 → e2-micro**
5. Boot disk: **Ubuntu 22.04 LTS**, Standard persistent disk, 30 GB හෝ අඩු
6. Firewall: **Allow HTTP traffic** tick කරන්න
7. **Create** press කරන්න

## 2. Port 8787 open කරන්න

1. **VPC network → Firewall → Create firewall rule**
2. Name: `allow-security-patrol`
3. Targets: **All instances in the network**
4. Source IPv4 ranges: `0.0.0.0/0`
5. Protocols and ports: **Specified protocols and ports → TCP → 8787**
6. **Create** press කරන්න

## 3. File එක upload කරන්න

1. VM list එකේ **SSH** press කරන්න.
2. SSH window එකේ upload icon එකෙන් `security-patrol-deployable.zip` upload කරන්න.
3. SSH එකේ run කරන්න:

```bash
sudo apt-get update && sudo apt-get install -y unzip
unzip security-patrol-deployable.zip -d security-patrol
cd security-patrol
chmod +x deploy-gcp.sh
./deploy-gcp.sh
```

## 4. App එක open කරන්න

VM එකේ **External IP** එක අරගෙන browser එකේ යන්න:

```text
http://EXTERNAL-IP:8787
```

උදා: `http://34.120.10.5:8787`

## 5. මුලින්ම කරන්න ඕන දේ

1. Super Admin account එක හදන්න.
2. Patrol Locations add කරන්න.
3. Officers add කරලා login accounts හදන්න.
4. Officer ලට address එකයි username එකයි දෙන්න. Super Admin ට විතරයි password එකක් තියෙන්නේ.

## Note

Data තියෙන්නේ VM එකේ `/opt/security-patrol/data/db.json` එකේ. VM එක delete කරන්න කලින් ඒ file එක backup කරන්න.
