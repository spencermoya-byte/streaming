// ─────────────────────────────────────────────────────────────
//  sms.js — Sends codes to family members via email-to-SMS
//  Uses free carrier gateway addresses. No Twilio, no cost.
// ─────────────────────────────────────────────────────────────

const nodemailer = require('nodemailer');
const config     = require('./config');

// ── Mail transport ────────────────────────────────────────────
// Uses the family Gmail account to send outbound emails.
// App password is set in .env — NOT the regular Gmail password.
// Generate one at: myaccount.google.com/apppasswords
let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_ADDRESS,
      pass: process.env.GMAIL_APP_PASSWORD,
    },
  });
  return transporter;
}

// ── Service name lookup ───────────────────────────────────────
function getServiceName(serviceId) {
  const service = config.services.find(function(s) {
    return s.id === serviceId;
  });
  return service ? service.name : serviceId;
}

// ── Gateway address builder ───────────────────────────────────
/**
 * Builds the carrier gateway email address for a family member.
 * e.g. 19092225253 on verizon → 19092225253@vtext.com
 * Strips the leading country code 1 for the gateway address.
 */
function buildGatewayAddress(person) {
  const gateway = config.carrierGateways[person.carrier];
  if (!gateway) {
    throw new Error('Unknown carrier "' + person.carrier + '" for ' + person.name);
  }

  // Most carrier gateways expect 10-digit number (no country code)
  let number = person.phone;
  if (number.startsWith('1') && number.length === 11) {
    number = number.slice(1);
  }

  return number + '@' + gateway;
}

// ── Main send function ────────────────────────────────────────
/**
 * Sends a verification code to a family member via SMS gateway.
 *
 * @param {object} person    - Family member from config.family
 * @param {string} serviceId - Service ID e.g. 'netflix'
 * @param {string} code      - The verification code
 */
async function sendCode(person, serviceId, code) {
  const serviceName = getServiceName(serviceId);
  const to          = buildGatewayAddress(person);

  // Keep the message short — SMS has a 160 char limit
  const message = serviceName + ' code: ' + code;

  console.log('[sms] Sending to ' + person.name + ' (' + to + '): ' + message);

  try {
    await getTransporter().sendMail({
      from:    process.env.GMAIL_ADDRESS,
      to:      to,
      subject: message,  // Some gateways use subject as the SMS body
      text:    message,
    });
    console.log('[sms] Delivered to ' + person.name);
  } catch (err) {
    console.error('[sms] Failed to send to ' + person.name + ':', err.message);
    throw err;
  }
}

module.exports = { sendCode };
