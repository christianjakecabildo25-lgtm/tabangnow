const crypto = require('crypto');

const PREFIX = 'tabangnow:pledge:';

// Signs the pledge id with QR_SECRET. Only the server can make a valid token.
function makeToken(pledgeId) {
  return crypto
    .createHmac('sha256', process.env.QR_SECRET)
    .update(String(pledgeId))
    .digest('hex')
    .slice(0, 32);
}

// The text that goes inside the QR code
function buildPayload(pledgeId) {
  return `${PREFIX}${pledgeId}:${makeToken(pledgeId)}`;
}

// Splits scanned text into { pledgeId, token }, or returns null if the format is wrong
function parsePayload(text) {
  if (typeof text !== 'string' || !text.startsWith(PREFIX)) return null;
  const [pledgeId, token] = text.slice(PREFIX.length).split(':');
  if (!/^[a-f0-9]{24}$/i.test(pledgeId || '') || !/^[a-f0-9]{32}$/.test(token || '')) return null;
  return { pledgeId, token };
}

// Timing-safe comparison so the token cannot be guessed by measuring response time
function verifyToken(pledgeId, token) {
  const expected = Buffer.from(makeToken(pledgeId));
  const given = Buffer.from(String(token));
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

module.exports = { buildPayload, parsePayload, verifyToken };