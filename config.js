// ─────────────────────────────────────────────────────────────
//  config.js — Family registry and app settings
//  Edit this file to match your family's info.
// ─────────────────────────────────────────────────────────────

const config = {

  // ── FAMILY MEMBERS ──────────────────────────────────────────
  // phone: digits only with country code — used to identify who
  //        texted the Google Voice number.
  // carrier: their cell carrier, used to build the SMS gateway
  //          address so the Pi can text them back for free.
  //
  // Common carriers:
  //   verizon   → number@vtext.com
  //   att       → number@txt.att.net
  //   tmobile   → number@tmomail.net
  //   cricket   → number@sms.cricketwireless.net
  //   boost     → number@sms.myboostmobile.com
  //   metropcs  → number@mymetropcs.com
  family: [
    {
      name:    'Mom',
      phone:   '15625228722',
      carrier: 'verizon',
    },
    {
      name:    'Dad',
      phone:   '16264842911',
      carrier: 'verizon',
    },
    {
      name:    'Nick',
      phone:   '16264840231',
      carrier: 'tmobile',
    },
    {
      name:    'Catherine',
      phone:   '19092433513',
      carrier: 'tmobile',
    },
    {
      name:    'Spencer',
      phone:   '19092225253',
      carrier: 'verizon',
    },
  ],

  // ── CARRIER GATEWAY MAP ──────────────────────────────────────
  // Maps carrier name to its free email-to-SMS gateway domain.
  carrierGateways: {
    verizon:  'vtext.com',
    att:      'txt.att.net',
    tmobile:  'tmomail.net',
    cricket:  'sms.cricketwireless.net',
    boost:    'sms.myboostmobile.com',
    metropcs: 'mymetropcs.com',
  },

  // ── ADMIN ────────────────────────────────────────────────────
  // Fallback recipient if a code arrives with no active claim.
  adminName: 'Spencer',

  // ── GOOGLE VOICE ─────────────────────────────────────────────
  // The Google Voice number linked to the family Gmail account.
  // Digits only, include country code.
  googleVoiceNumber: '1555XXXXXXX',

  // ── GMAIL ────────────────────────────────────────────────────
  // How often to poll Gmail for new emails (milliseconds).
  // 1000 = every 1 second.
  pollIntervalMs: 1000,

  // ── CLAIMS ───────────────────────────────────────────────────
  // How long a claim stays open waiting for a code.
  // 600000 = 10 minutes.
  claimTimeoutMs: 600000,

  // ── SERVICES ─────────────────────────────────────────────────
  services: [
    { id: 'netflix',   name: 'Netflix'     },
    { id: 'hulu',      name: 'Hulu'        },
    { id: 'disney',    name: 'Disney+'     },
    { id: 'max',       name: 'Max'         },
    { id: 'peacock',   name: 'Peacock'     },
    { id: 'amazon',    name: 'Prime Video' },
    { id: 'paramount', name: 'Paramount+'  },
  ],

  // ── SERVER ───────────────────────────────────────────────────
  port: 3000,

};

module.exports = config;

