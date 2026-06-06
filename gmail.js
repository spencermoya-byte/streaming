// ─────────────────────────────────────────────────────────────
//  gmail.js — Gmail API poller
//  Watches the family Gmail inbox for two things:
//    1. Incoming streaming service verification codes
//    2. Incoming Google Voice texts (family claiming a service)
// ─────────────────────────────────────────────────────────────

const { google }   = require('googleapis');
const path         = require('path');
const fs           = require('fs');
const config       = require('./config');
const { extractCode }             = require('./extractor');
const { openClaim, matchClaim, closeClaim } = require('./claims');
const { sendCode }                = require('./sms');

// ── OAuth2 setup ─────────────────────────────────────────────
// Credentials are loaded from .env via server.js
// Token is stored in token.json after first login
const TOKEN_PATH = path.join(__dirname, 'token.json');

function getOAuthClient() {
  return new google.auth.OAuth2(
    process.env.GMAIL_CLIENT_ID,
    process.env.GMAIL_CLIENT_SECRET,
    'urn:ietf:wg:oauth:2.0:oob'  // desktop/Pi flow
  );
}

/**
 * Loads saved OAuth token from disk.
 * Run `node setup-auth.js` once to generate this.
 */
function loadToken(auth) {
  const token = JSON.parse(fs.readFileSync(TOKEN_PATH, 'utf8'));
  auth.setCredentials(token);
}

// ── Track processed emails ────────────────────────────────────
// Keeps a set of message IDs we've already handled so we don't
// process the same email twice between polls.
const processedIds = new Set();

// ── Main poll function ────────────────────────────────────────
/**
 * Starts polling Gmail on the configured interval.
 * Call this once from server.js at startup.
 */
function startPolling() {
  const auth = getOAuthClient();
  loadToken(auth);
  const gmail = google.gmail({ version: 'v1', auth });

  console.log('[gmail] Polling every ' + config.pollIntervalMs + 'ms');

  setInterval(async function() {
    try {
      await poll(gmail);
    } catch (err) {
      console.error('[gmail] Poll error:', err.message);
    }
  }, config.pollIntervalMs);
}

/**
 * Single poll — fetches unread emails from the last 5 minutes
 * and processes any that look relevant.
 */
async function poll(gmail) {
  // Only look at emails from the last 5 minutes to stay fast
  const after = Math.floor((Date.now() - 5 * 60 * 1000) / 1000);

  const res = await gmail.users.messages.list({
    userId: 'me',
    q: 'is:unread after:' + after,
    maxResults: 20,
  });

  const messages = res.data.messages;
  if (!messages || messages.length === 0) return;

  for (const msg of messages) {
    if (processedIds.has(msg.id)) continue;
    processedIds.add(msg.id);

    try {
      await processMessage(gmail, msg.id);
    } catch (err) {
      console.error('[gmail] Error processing message ' + msg.id + ':', err.message);
    }
  }

  // Keep processedIds from growing forever — trim if over 500
  if (processedIds.size > 500) {
    const arr = Array.from(processedIds);
    arr.slice(0, 250).forEach(function(id) { processedIds.delete(id); });
  }
}

/**
 * Fetches and processes a single email message.
 */
async function processMessage(gmail, messageId) {
  const res = await gmail.users.messages.get({
    userId: 'me',
    id: messageId,
    format: 'full',
  });

  const msg     = res.data;
  const headers = msg.payload.headers;
  const from    = getHeader(headers, 'From') || '';
  const subject = getHeader(headers, 'Subject') || '';
  const body    = extractBody(msg.payload);

  console.log('[gmail] New email — From: ' + from + ' | Subject: ' + subject);

  // ── Check if this is a Google Voice text ──────────────────
  if (isGoogleVoiceText(from)) {
    handleVoiceText(from, body);
    return;
  }

  // ── Check if this is a streaming service code ─────────────
  const result = extractCode(from, subject, body);
  if (result) {
    console.log('[gmail] Found code: ' + result.code + ' for service: ' + result.serviceId);
    handleCode(result.serviceId, result.code);
  }
}

// ── Google Voice handling ─────────────────────────────────────

/**
 * Returns true if the email is a Google Voice forwarded SMS.
 */
function isGoogleVoiceText(from) {
  return from.toLowerCase().includes('google.com') ||
         from.toLowerCase().includes('googlevoice') ||
         from.toLowerCase().includes('txt.voice.google.com');
}

/**
 * Parses an incoming Google Voice email to extract the sender's
 * phone number and message, then opens a claim for them.
 *
 * Google Voice emails come from: <number>@txt.voice.google.com
 * The body contains the SMS text the person sent.
 */
function handleVoiceText(from, body) {
  // Extract the phone number from the sender address
  const phoneMatch = from.match(/(\d{10,15})/);
  if (!phoneMatch) {
    console.log('[gmail] Could not parse phone number from Google Voice email');
    return;
  }

  const rawPhone = phoneMatch[1];
  // Normalize to 11-digit format with country code
  const phone = rawPhone.length === 10 ? '1' + rawPhone : rawPhone;

  // Find who this is in the family registry
  const person = config.family.find(function(p) {
    return p.phone === phone;
  });

  if (!person) {
    console.log('[gmail] Unknown sender: ' + phone + ' — ignoring');
    return;
  }

  // Parse the service they requested from the message body
  const requestedService = parseServiceFromText(body.toLowerCase().trim());
  if (!requestedService) {
    console.log('[gmail] Could not parse service from message: "' + body.trim() + '"');
    return;
  }

  console.log('[gmail] ' + person.name + ' claimed ' + requestedService);
  openClaim(person.name, requestedService);
}

/**
 * Matches a text message body to a service ID.
 * Handles common variations: "netflix", "nflx", "net flix", etc.
 */
function parseServiceFromText(text) {
  if (text.includes('netflix') || text.includes('nflx'))          return 'netflix';
  if (text.includes('hulu'))                                        return 'hulu';
  if (text.includes('disney'))                                      return 'disney';
  if (text.includes('max') || text.includes('hbo'))                return 'max';
  if (text.includes('peacock'))                                     return 'peacock';
  if (text.includes('prime') || text.includes('amazon'))           return 'amazon';
  if (text.includes('paramount'))                                   return 'paramount';
  return null;
}

// ── Code delivery ─────────────────────────────────────────────

/**
 * Matches an incoming code to the right person and sends it to them.
 */
async function handleCode(serviceId, code) {
  const claim = matchClaim(serviceId);

  if (!claim) {
    // No one claimed this service — send to admin as fallback
    const admin = config.family.find(function(p) {
      return p.name === config.adminName;
    });
    if (admin) {
      console.log('[gmail] No claim for ' + serviceId + ' — sending to admin ' + admin.name);
      await sendCode(admin, serviceId, code);
    }
    return;
  }

  const person = config.family.find(function(p) {
    return p.name === claim.personName;
  });

  if (!person) {
    console.log('[gmail] Claim person not found in family registry: ' + claim.personName);
    return;
  }

  await sendCode(person, serviceId, code);
  closeClaim(claim.claimId);
}

// ── Helpers ───────────────────────────────────────────────────

function getHeader(headers, name) {
  const h = headers.find(function(h) {
    return h.name.toLowerCase() === name.toLowerCase();
  });
  return h ? h.value : null;
}

/**
 * Recursively extracts plain text from a Gmail message payload.
 */
function extractBody(payload) {
  if (!payload) return '';

  // Direct body data
  if (payload.body && payload.body.data) {
    return Buffer.from(payload.body.data, 'base64').toString('utf8');
  }

  // Multipart — walk the parts
  if (payload.parts) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body && part.body.data) {
        return Buffer.from(part.body.data, 'base64').toString('utf8');
      }
    }
    // Fall back to first part with data
    for (const part of payload.parts) {
      const text = extractBody(part);
      if (text) return text;
    }
  }

  return '';
}

module.exports = { startPolling };
