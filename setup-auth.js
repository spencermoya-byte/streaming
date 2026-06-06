// ─────────────────────────────────────────────────────────────
//  setup-auth.js — One-time Gmail OAuth authorization
//  Run this ONCE on the Pi to generate token.json
//  After that, the server handles everything automatically.
//
//  Usage: node setup-auth.js
// ─────────────────────────────────────────────────────────────

require('dotenv').config();

const { google } = require('googleapis');
const readline   = require('readline');
const fs         = require('fs');
const path       = require('path');

const TOKEN_PATH = path.join(__dirname, 'token.json');

const SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',  // read emails
  'https://mail.google.com/',                         // needed for nodemailer send
];

async function main() {
  console.log('\n=== StreamCode Gmail Setup ===\n');

  if (!process.env.GMAIL_CLIENT_ID || !process.env.GMAIL_CLIENT_SECRET) {
    console.error('ERROR: GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET must be set in .env');
    console.error('See README.md for instructions on creating Gmail API credentials.');
    process.exit(1);
  }

  const auth = new google.auth.OAuth2(
    process.env.GMAIL_CLIENT_ID,
    process.env.GMAIL_CLIENT_SECRET,
    'urn:ietf:wg:oauth:2.0:oob'
  );

  // Generate the auth URL
  const authUrl = auth.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent',  // forces refresh token to be returned
  });

  console.log('Step 1: Open this URL in your browser:\n');
  console.log(authUrl);
  console.log('\nStep 2: Sign in with the family Gmail account.');
  console.log('Step 3: Copy the code shown on screen and paste it below.\n');

  const rl = readline.createInterface({
    input:  process.stdin,
    output: process.stdout,
  });

  rl.question('Paste the code here: ', async function(code) {
    rl.close();
    code = code.trim();

    try {
      const { tokens } = await auth.getToken(code);
      auth.setCredentials(tokens);

      fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens, null, 2));
      console.log('\n✓ token.json saved successfully.');
      console.log('✓ Gmail is authorized. You can now run: npm start\n');
    } catch (err) {
      console.error('\nERROR: Could not exchange code for token:', err.message);
      console.error('Make sure you copied the full code and try again.\n');
      process.exit(1);
    }
  });
}

main();
