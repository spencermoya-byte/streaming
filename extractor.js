// ─────────────────────────────────────────────────────────────
//  extractor.js — Pulls verification codes out of emails
//  Returns { serviceId, code } or null if no match found.
// ─────────────────────────────────────────────────────────────

// Each entry has:
//   senderPatterns : strings that must appear in the FROM address
//   subjectPattern : regex to match the email subject
//   codePattern    : regex to extract the code from the email body
const SERVICE_PATTERNS = [
  {
    serviceId: 'netflix',
    senderPatterns: ['netflix.com'],
    subjectPattern: /sign.in|verify|code|access/i,
    codePattern: /\b(\d{4,8})\b/,
  },
  {
    serviceId: 'hulu',
    senderPatterns: ['hulu.com'],
    subjectPattern: /verify|code|sign.in|access/i,
    codePattern: /\b(\d{4,8})\b/,
  },
  {
    serviceId: 'disney',
    senderPatterns: ['disneyplus.com', 'disney-plus.net', 'disney.com'],
    subjectPattern: /verify|code|sign.in|one.time/i,
    codePattern: /\b(\d{4,8})\b/,
  },
  {
    serviceId: 'max',
    senderPatterns: ['max.com', 'hbomax.com'],
    subjectPattern: /verify|code|sign.in|one.time/i,
    codePattern: /\b(\d{4,8})\b/,
  },
  {
    serviceId: 'peacock',
    senderPatterns: ['peacocktv.com', 'nbcuni.com'],
    subjectPattern: /verify|code|sign.in|one.time/i,
    codePattern: /\b(\d{4,8})\b/,
  },
  {
    serviceId: 'amazon',
    senderPatterns: ['amazon.com', 'primevideo.com'],
    subjectPattern: /verify|code|sign.in|one.time|amazon/i,
    codePattern: /\b(\d{4,8})\b/,
  },
  {
    serviceId: 'paramount',
    senderPatterns: ['paramount.com', 'cbs.com'],
    subjectPattern: /verify|code|sign.in|one.time/i,
    codePattern: /\b(\d{4,8})\b/,
  },
];

/**
 * Attempts to extract a streaming service code from an email.
 *
 * @param {string} from    - The sender's email address
 * @param {string} subject - The email subject line
 * @param {string} body    - The plain text email body
 * @returns {{ serviceId: string, code: string } | null}
 */
function extractCode(from, subject, body) {
  for (const pattern of SERVICE_PATTERNS) {
    // Check if the sender matches this service
    const senderMatch = pattern.senderPatterns.some(function(s) {
      return from.toLowerCase().includes(s);
    });
    if (!senderMatch) continue;

    // Check if the subject looks like a verification email
    if (!pattern.subjectPattern.test(subject)) continue;

    // Try to extract the code from the body
    const match = body.match(pattern.codePattern);
    if (match) {
      return {
        serviceId: pattern.serviceId,
        code: match[1],
      };
    }
  }

  return null;
}

module.exports = { extractCode };
