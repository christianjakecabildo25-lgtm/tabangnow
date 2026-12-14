// Runs the whole TabangNow flow against the running server and prints a PASS/FAIL table.
// Usage: start the server (npm run dev), then in another window: npm run smoke
require('dotenv').config();

const BASE = `http://localhost:${process.env.PORT || 5000}/api/v1`;
const results = [];

async function call(method, path, token, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch (e) {
    data = null;
  }
  return { status: res.status, data };
}

// expected can be a number or an array of acceptable numbers
function check(id, name, expected, actual, extraOk = true, note = '') {
  const list = Array.isArray(expected) ? expected : [expected];
  const pass = list.includes(actual) && extraOk;
  results.push({ id, name, expected: list.join(' or '), actual, pass, note });
}

async function main() {
  const stamp = Date.now();
  const donorEmail = `smoke.donor.${stamp}@example.com`;
  const orgEmail = `smoke.org.${stamp}@example.com`;
  const pass = 'Smoke12345';
  const future = new Date(Date.now() + 30 * 86400000).toISOString();
  const title = `Smoke rice ${stamp}`;

  // ---- Accounts ----
  let r = await call('POST', '/auth/register', null, { name: 'Smoke Donor', email: donorEmail, password: pass, role: 'donor' });
  check('T01', 'Register a donor', 201, r.status);
  const donorToken = r.data && r.data.token;

  r = await call('POST', '/auth/register', null, { name: 'Smoke Donor', email: donorEmail, password: pass, role: 'donor' });
  check('T02', 'Register with a duplicate email', 409, r.status);

  r = await call('POST', '/auth/register', null, { name: 'Short Pass', email: `short.${stamp}@example.com`, password: '123', role: 'donor' });
  check('T03', 'Register with a 3-character password', 422, r.status);

  r = await call('POST', '/auth/login', null, { email: donorEmail, password: pass });
  check('T04', 'Login with correct password', 200, r.status, !!(r.data && r.data.token));

  r = await call('POST', '/auth/login', null, { email: donorEmail, password: 'WrongPass999' });
  check('T05', 'Login with wrong password', 401, r.status);

  r = await call('GET', '/auth/me', null);
  check('T06', 'Read profile without a token', 401, r.status);

  r = await call('POST', '/auth/login', null, { email: { $gt: '' }, password: { $gt: '' } });
  check('T07', 'Login with a NoSQL injection payload', [400, 401, 422], r.status);

  r = await call('POST', '/auth/register', null, {
    name: 'Smoke Org Rep', email: orgEmail, password: pass, role: 'org',
    organization: { name: `Smoke Barangay ${stamp}`, type: 'barangay', address: 'Zamboanga City', contactNumber: '09170000000' },
  });
  check('T08', 'Register an organization (starts pending)', 201, r.status);
  const orgToken = r.data && r.data.token;

  r = await call('POST', '/auth/login', null, { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
  check('T09', 'Admin login', 200, r.status, !!(r.data && r.data.token), r.status === 401 ? 'Check ADMIN_PASSWORD in .env and run npm run seed' : '');
  const adminToken = r.data && r.data.token;
  if (!donorToken || !orgToken || !adminToken) return;

  // ---- Organization verification ----
  const needBody = { title, category: 'food', itemName: 'Rice', unit: 'kg', quantityRequested: 100, deadline: future };

  r = await call('POST', '/needs', orgToken, needBody);
  check('T10', 'Unverified organization posts a need', 403, r.status);

  r = await call('GET', '/auth/me', orgToken);
  const orgId = r.data && r.data.organization && r.data.organization._id;

  r = await call('PATCH', `/organizations/${orgId}/verify`, donorToken);
  check('T11', 'Donor tries to verify an organization', 403, r.status);

  r = await call('PATCH', `/organizations/${orgId}/verify`, adminToken);
  check('T12', 'Admin verifies the organization', 200, r.status);

  // ---- Needs ----
  r = await call('POST', '/needs', orgToken, needBody);
  check('T13', 'Verified organization posts a need (100 kg)', 201, r.status);
  const needId = r.data && r.data.need && r.data.need._id;

  r = await call('POST', '/needs', orgToken, { ...needBody, deadline: '2020-01-01T00:00:00Z' });
  check('T14', 'Post a need with a past deadline', 422, r.status);

  r = await call('POST', '/needs', donorToken, needBody);
  check('T15', 'Donor tries to post a need', 403, r.status);

  r = await call('GET', `/needs?q=${encodeURIComponent(title)}`, donorToken);
  check('T16', 'Donor finds the need by searching', 200, r.status, !!(r.data && r.data.needs && r.data.needs.some((n) => n._id === needId)));
  if (!needId) return;

  // ---- Pledges ----
  r = await call('POST', `/needs/${needId}/pledges`, donorToken, { quantity: 60 });
  check('T17', 'Donor pledges 60 of 100 kg', 201, r.status);
  const pledgeId = r.data && r.data.pledge && r.data.pledge._id;

  r = await call('POST', `/needs/${needId}/pledges`, donorToken, { quantity: 50 });
  check('T18', 'Pledge 50 when only 40 are left', 409, r.status);

  r = await call('POST', `/needs/${needId}/pledges`, orgToken, { quantity: 5 });
  check('T19', 'Organization tries to pledge', 403, r.status);

  // Two pledges at the same moment for a small need: only one may win
  r = await call('POST', '/needs', orgToken, { ...needBody, title: `${title} race`, quantityRequested: 30 });
  const raceId = r.data && r.data.need && r.data.need._id;
  const race = await Promise.all([
    call('POST', `/needs/${raceId}/pledges`, donorToken, { quantity: 20 }),
    call('POST', `/needs/${raceId}/pledges`, donorToken, { quantity: 20 }),
  ]);
  const codes = race.map((x) => x.status).sort();
  check('T20', 'Two simultaneous pledges for the last units (30 kg needed, 20 + 20)', '201,409', codes.join(','), true, 'Atomic reservation: exactly one succeeds');

  // ---- Status flow and QR ----
  r = await call('PATCH', `/pledges/${pledgeId}/status`, donorToken, { status: 'collected' });
  check('T21', 'Pledge: pledged to collected', 200, r.status);

  r = await call('PATCH', `/pledges/${pledgeId}/status`, donorToken, { status: 'delivered' });
  check('T22', 'Pledge: collected to delivered', 200, r.status);

  r = await call('PATCH', `/pledges/${pledgeId}/status`, donorToken, { status: 'cancelled' });
  check('T23', 'Cancel an already delivered pledge', 409, r.status);

  r = await call('GET', `/pledges/${pledgeId}/qr`, orgToken);
  check('T24', 'Organization asks for the donor QR code', 403, r.status);

  r = await call('GET', `/pledges/${pledgeId}/qr`, donorToken);
  check('T25', 'Donor gets the QR code', 200, r.status, !!(r.data && r.data.payload));
  const payload = r.data && r.data.payload;

  r = await call('POST', '/pledges/receive', orgToken, { payload: payload.slice(0, -1) + (payload.endsWith('0') ? '1' : '0') });
  check('T26', 'Scan a tampered QR code', 400, r.status);

  r = await call('POST', '/pledges/receive', donorToken, { payload });
  check('T27', 'Donor tries to confirm receipt', 403, r.status);

  r = await call('POST', '/pledges/receive', orgToken, { payload });
  check('T28', 'Organization scans the real QR code', 200, r.status, !!(r.data && r.data.pledge && r.data.pledge.status === 'received'));

  r = await call('POST', '/pledges/receive', orgToken, { payload });
  check('T29', 'Scan the same QR code a second time', 409, r.status);

  r = await call('GET', `/needs/${needId}`, donorToken);
  check('T30', 'Need shows 60 pledged and 60 received', 200, r.status, !!(r.data && r.data.need && r.data.need.quantityPledged === 60 && r.data.need.quantityReceived === 60));

  // Cancel releases the reserved units
  r = await call('POST', `/needs/${needId}/pledges`, donorToken, { quantity: 10 });
  const p2 = r.data && r.data.pledge && r.data.pledge._id;
  await call('PATCH', `/pledges/${p2}/status`, donorToken, { status: 'cancelled' });
  r = await call('GET', `/needs/${needId}`, donorToken);
  check('T31', 'Cancelling a pledge releases its units (pledged back to 60)', 200, r.status, !!(r.data && r.data.need && r.data.need.quantityPledged === 60));

  // ---- Audit trail ----
  r = await call('GET', `/audit?entityType=pledge&entityId=${pledgeId}`, adminToken);
  const actions = ((r.data && r.data.logs) || []).map((l) => l.action);
  const wanted = ['pledge.created', 'pledge.collected', 'pledge.delivered', 'pledge.received'];
  check('T32', 'Audit trail holds all four pledge steps', 200, r.status, wanted.every((a) => actions.includes(a)));

  r = await call('GET', '/audit', donorToken);
  check('T33', 'Donor tries to read the audit trail', 403, r.status);

  // ---- Notifications ----
  r = await call('GET', '/notifications', orgToken);
  const titles = ((r.data && r.data.notifications) || []).map((n) => n.title);
  check('T34', 'Organization received a "New pledge" alert', 200, r.status, titles.includes('New pledge'));

  r = await call('GET', '/notifications', donorToken);
  const dTitles = ((r.data && r.data.notifications) || []).map((n) => n.title);
  check('T35', 'Donor received a "Donation received" alert', 200, r.status, dTitles.includes('Donation received'));
}

main()
  .catch((err) => {
    console.error(`\nCould not run the tests: ${err.cause && err.cause.code === 'ECONNREFUSED' ? 'the server is not running on ' + BASE : err.message}`);
    process.exitCode = 2;
  })
  .finally(() => {
    if (!results.length) return;
    console.log('\nID   Result  Expected  Actual   Test');
    console.log('---  ------  --------  -------  ----');
    results.forEach((x) => {
      console.log(`${x.id}  ${x.pass ? 'PASS' : 'FAIL'}    ${String(x.expected).padEnd(8)}  ${String(x.actual).padEnd(7)}  ${x.name}${x.note && !x.pass ? '  <- ' + x.note : ''}`);
    });
    const failed = results.filter((x) => !x.pass).length;
    console.log(`\n${results.length - failed} passed, ${failed} failed, ${results.length} total`);
    if (failed) process.exitCode = 1;
  });