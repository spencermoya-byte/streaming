# StreamCode

Family streaming login code delivery system. Runs on a Raspberry Pi — watches the family Gmail for verification codes and texts them directly to whoever requested it.

---

## How It Works

**Google Voice (SMS) system:**
1. Family member texts the Google Voice number (e.g. "Netflix")
2. Pi sees the text arrive in Gmail and opens a claim for that person
3. Family member goes to Netflix and triggers a login code
4. Code arrives in Gmail — Pi matches it to the claim and texts it back

**Web app system:**
1. Family member opens the web app on their phone
2. Taps their name and the platform
3. Triggers the login code on the streaming service
4. Code appears on screen automatically

---

## File Structure

```
streamcode/
├── server.js        — Main app, serves web app + API
├── gmail.js         — Gmail poller (codes + Google Voice texts)
├── claims.js        — Tracks who requested what service
├── extractor.js     — Pulls codes out of emails
├── sms.js           — Sends codes via carrier SMS gateway
├── setup-auth.js    — One-time Gmail OAuth setup
├── config.js        — Family registry + settings
├── .env             — Secrets (never commit this)
├── .env.example     — Template for .env
├── package.json     — Dependencies
└── public/
    └── index.html   — Web app
```

---

## Setup Guide

### Step 1 — Raspberry Pi prerequisites

SSH into your Pi and make sure Node.js is installed:

```bash
node -v
```

If not installed:

```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
```

---

### Step 2 — Clone the repo

```bash
git clone https://github.com/yourusername/streamcode.git
cd streamcode
npm install
```

---

### Step 3 — Set up Google Voice

1. Go to [voice.google.com](https://voice.google.com)
2. Sign in with the **family Gmail account**
3. Claim a free phone number
4. Under Settings → Calls, enable **Forward calls to Google Voice**
5. Under Settings → Messages, make sure **Forward messages to email** is ON
6. Update `config.js` with the Google Voice number

---

### Step 4 — Create Gmail API credentials

1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. Create a new project — name it "StreamCode"
3. Go to **APIs & Services → Enable APIs**
4. Search for and enable **Gmail API**
5. Go to **APIs & Services → OAuth consent screen**
   - Choose **External**
   - App name: StreamCode
   - Add your family Gmail as a test user
6. Go to **APIs & Services → Credentials**
   - Click **Create Credentials → OAuth client ID**
   - Application type: **Desktop app**
   - Name: StreamCode
7. Download the credentials — copy the **Client ID** and **Client Secret**

---

### Step 5 — Create Gmail App Password

This lets the Pi send emails (SMS delivery) through Gmail without using your real password.

1. Go to [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)
2. Sign in with the family Gmail account
3. Select app: **Mail** — Select device: **Other** — type "StreamCode"
4. Copy the 16-character password shown

---

### Step 6 — Configure .env

```bash
cp .env.example .env
nano .env
```

Fill in:
- `GMAIL_ADDRESS` — the family Gmail address
- `GMAIL_APP_PASSWORD` — the app password from Step 5
- `GMAIL_CLIENT_ID` — from Step 4
- `GMAIL_CLIENT_SECRET` — from Step 4

Save with `Ctrl+X → Y → Enter`

---

### Step 7 — Configure family members

Edit `config.js`:
- Confirm phone numbers are correct
- Set each person's carrier
- Set the `googleVoiceNumber`

---

### Step 8 — Authorize Gmail (one time only)

```bash
node setup-auth.js
```

This will print a URL. Open it in a browser, sign in with the family Gmail, copy the code, paste it back into the terminal. A `token.json` file will be saved — the server uses this from now on automatically.

---

### Step 9 — Move the web app into place

```bash
mkdir -p public
mv index.html public/
```

---

### Step 10 — Run the server

```bash
npm start
```

You should see:
```
[server] StreamCode running on http://localhost:3000
[gmail] Polling every 1000ms
```

The web app is now accessible at `http://<pi-ip-address>:3000` from any device on your home network.

---

### Step 11 — Auto-start on boot (recommended)

So the server starts automatically whenever the Pi powers on:

```bash
sudo nano /etc/systemd/system/streamcode.service
```

Paste this (replace `pi` with your username if different):

```
[Unit]
Description=StreamCode
After=network.target

[Service]
ExecStart=/usr/bin/node /home/pi/streamcode/server.js
WorkingDirectory=/home/pi/streamcode
Restart=always
User=pi
EnvironmentFile=/home/pi/streamcode/.env

[Install]
WantedBy=multi-user.target
```

Save, then enable it:

```bash
sudo systemctl daemon-reload
sudo systemctl enable streamcode
sudo systemctl start streamcode
```

Check it's running:

```bash
sudo systemctl status streamcode
```

---

## Finding Your Pi's IP Address

```bash
hostname -I
```

Bookmark `http://<that-ip>:3000` on everyone's phone.

---

## Updating

When you push changes to git, on the Pi:

```bash
cd streamcode
git pull
npm install
sudo systemctl restart streamcode
```

---

## Troubleshooting

**Codes not arriving:**
- Check `sudo systemctl status streamcode` for errors
- Make sure Google Voice "forward to email" is enabled
- Run `node setup-auth.js` again if you see auth errors

**SMS not delivering:**
- Double check carrier in `config.js`
- Some carriers have gateway delays — Verizon and T-Mobile are fastest
- Make sure Gmail App Password is correct in `.env`

**Web app not loading:**
- Make sure `index.html` is inside the `public/` folder
- Check Pi is on and server is running
- Use the Pi's local IP, not `localhost`

---

## .gitignore

Make sure your repo has a `.gitignore` with at least:

```
.env
token.json
node_modules/
```
