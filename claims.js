// ─────────────────────────────────────────────────────────────
//  claims.js — Manages active code requests
//  Tracks who claimed which service and when, handles timeouts,
//  and matches incoming codes to the right person.
// ─────────────────────────────────────────────────────────────

const config = require('./config');

// Active claims stored in memory.
// Structure: { claimId: { person, serviceId, createdAt, timer } }
const claims = {};

// Simple incrementing ID
let nextId = 1;

/**
 * Opens a new claim for a person requesting a service code.
 * If that person already has an open claim for the same service,
 * it resets the timer. If a different person already claimed the
 * same service, both claims stay open — first code in wins.
 *
 * @param {string} personName - Name matching config.family
 * @param {string} serviceId  - Service ID matching config.services
 * @returns {string} claimId
 */
function openClaim(personName, serviceId) {
  // If this person already has an open claim for this service, reset it
  const existing = findClaimByPersonAndService(personName, serviceId);
  if (existing) {
    clearTimeout(claims[existing].timer);
    claims[existing].timer = scheduleTimeout(existing);
    claims[existing].createdAt = Date.now();
    console.log('[claims] Reset existing claim ' + existing + ' for ' + personName + ' / ' + serviceId);
    return existing;
  }

  const claimId = String(nextId++);
  claims[claimId] = {
    claimId,
    personName,
    serviceId,
    createdAt: Date.now(),
    timer: scheduleTimeout(claimId),
  };

  console.log('[claims] Opened claim ' + claimId + ' for ' + personName + ' / ' + serviceId);
  return claimId;
}

/**
 * Finds the best matching open claim for an incoming code.
 * If multiple people claimed the same service, the oldest
 * claim wins (they requested it first).
 *
 * @param {string} serviceId
 * @returns {object|null} claim object or null
 */
function matchClaim(serviceId) {
  const matching = Object.values(claims).filter(function(c) {
    return c.serviceId === serviceId;
  });

  if (matching.length === 0) return null;

  // Return the oldest claim (lowest createdAt)
  matching.sort(function(a, b) { return a.createdAt - b.createdAt; });
  return matching[0];
}

/**
 * Closes a claim after a code has been delivered or it times out.
 * @param {string} claimId
 */
function closeClaim(claimId) {
  if (!claims[claimId]) return;
  clearTimeout(claims[claimId].timer);
  console.log('[claims] Closed claim ' + claimId);
  delete claims[claimId];
}

/**
 * Returns all currently open claims (useful for debugging).
 * @returns {object[]}
 */
function listClaims() {
  return Object.values(claims).map(function(c) {
    return {
      claimId:    c.claimId,
      personName: c.personName,
      serviceId:  c.serviceId,
      ageSeconds: Math.floor((Date.now() - c.createdAt) / 1000),
    };
  });
}

/**
 * Looks up a claim by person name and service ID.
 * @param {string} personName
 * @param {string} serviceId
 * @returns {string|null} claimId or null
 */
function findClaimByPersonAndService(personName, serviceId) {
  const found = Object.values(claims).find(function(c) {
    return c.personName === personName && c.serviceId === serviceId;
  });
  return found ? found.claimId : null;
}

/**
 * Schedules auto-expiry for a claim.
 * @param {string} claimId
 * @returns {NodeJS.Timeout}
 */
function scheduleTimeout(claimId) {
  return setTimeout(function() {
    if (claims[claimId]) {
      console.log('[claims] Claim ' + claimId + ' expired for ' + claims[claimId].personName + ' / ' + claims[claimId].serviceId);
      delete claims[claimId];
    }
  }, config.claimTimeoutMs);
}

module.exports = { openClaim, matchClaim, closeClaim, listClaims };
