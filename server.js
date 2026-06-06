// ─────────────────────────────────────────────────────────────
//  server.js — Main entry point
//  Serves the web app and starts the Gmail poller.
// ─────────────────────────────────────────────────────────────

require('dotenv').config();

const express        = require('express');
const path           = require('path');
const config         = require('./config');
const { startPolling }           = require('./gmail');
const { openClaim, matchClaim, listClaims } = require('./claims');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── API: Open a claim (web app) ───────────────────────────────
// Called when a user taps their name + service on the web app.
// Body: { person: 'Spencer', service: 'netflix' }
app.post('/api/claim', function(req, res) {
  const { person, service } = req.body;

  if (!person || !service) {
    return res.status(400).json({ error: 'Missing person or service' });
  }

  // Validate person exists in family registry
  const knownPerson = config.family.find(function(p) {
    return p.name === person;
  });
  if (!knownPerson) {
    return res.status(400).json({ error: 'Unknown person: ' + person });
  }

  // Validate service exists
  const knownService = config.services.find(function(s) {
    return s.id === service;
  });
  if (!knownService) {
    return res.status(400).json({ error: 'Unknown service: ' + service });
  }

  const claimId = openClaim(person, service);
  console.log('[server] Web claim opened: ' + person + ' / ' + service + ' (' + claimId + ')');
  res.json({ claimId });
});

// ── API: Poll for a code (web app) ────────────────────────────
// The web app polls this every 3 seconds after opening a claim.
// Returns { code } if a code has arrived, or {} if still waiting.
app.get('/api/code', function(req, res) {
  const { person, service } = req.query;

  if (!person || !service) {
    return res.status(400).json({ error: 'Missing person or service' });
  }

  // Check if there's a pending code for this person/service
  const pending = getPendingCode(person, service);
  if (pending) {
    clearPendingCode(person, service);
    return res.json({ code: pending });
  }

  res.json({});
});

// ── API: List active claims (debug) ──────────────────────────
app.get('/api/claims', function(req, res) {
  res.json(listClaims());
});

// ── Pending codes store ───────────────────────────────────────
// When a code arrives for a web app user, it's held here until
// the web app polls and picks it up.
const pendingCodes = {};

function storePendingCode(personName, serviceId, code) {
  const key = personName + ':' + serviceId;
  pendingCodes[key] = code;
  console.log('[server] Stored pending code for ' + key);
}

function getPendingCode(personName, serviceId) {
  return pendingCodes[personName + ':' + serviceId] || null;
}

function clearPendingCode(personName, serviceId) {
  delete pendingCodes[personName + ':' + serviceId];
}

// Export so gmail.js can store codes for web app users
module.exports.storePendingCode = storePendingCode;

// ── Start ─────────────────────────────────────────────────────
app.listen(config.port, function() {
  console.log('[server] StreamCode running on http://localhost:' + config.port);
  console.log('[server] Family members: ' + config.family.map(function(p) { return p.name; }).join(', '));
  startPolling();
});
