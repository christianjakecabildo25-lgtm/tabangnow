const express = require('express');
const Organization = require('../models/Organization');
const User = require('../models/User');
const Need = require('../models/Need');
const Pledge = require('../models/Pledge');
const { auth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/common');

const router = express.Router();
router.use(auth);

const TZ = 'Asia/Manila';
const NEED_ORDER = ['open', 'partially_pledged', 'fully_pledged', 'fulfilled', 'expired', 'closed'];
const PLEDGE_ORDER = ['offered', 'pledged', 'collected', 'delivered', 'received', 'declined', 'cancelled'];

const pretty = (k) => String(k).replace(/_/g, ' ');
const sum = (counts) => Object.values(counts).reduce((a, b) => a + b, 0);

// { status: count } for any collection
async function countBy(Model, field, match = {}) {
  const rows = await Model.aggregate([{ $match: match }, { $group: { _id: `$${field}`, n: { $sum: 1 } } }]);
  return Object.fromEntries(rows.map((r) => [r._id, r.n]));
}

// Turns { status: count } into bars in a fixed order
const toBars = (counts, order) => order.map((k) => ({ label: pretty(k), value: counts[k] || 0 }));

// Total units requested / pledged / received across needs (closed needs are left out)
async function unitTotals(match = {}) {
  const [row] = await Need.aggregate([
    { $match: { status: { $ne: 'closed' }, ...match } },
    {
      $group: {
        _id: null,
        requested: { $sum: '$quantityRequested' },
        pledged: { $sum: '$quantityPledged' },
        received: { $sum: '$quantityReceived' },
      },
    },
  ]);
  return row || { requested: 0, pledged: 0, received: 0 };
}

// Pledges created on each of the last 7 days (Philippine time)
async function pledgesLast7Days(match = {}) {
  const labels = [];
  for (let i = 6; i >= 0; i -= 1) {
    labels.push(new Date(Date.now() - i * 86400000).toLocaleDateString('en-CA', { timeZone: TZ }));
  }
  const since = new Date(`${labels[0]}T00:00:00+08:00`);
  const rows = await Pledge.aggregate([
    { $match: { ...match, createdAt: { $gte: since } } },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: TZ } }, n: { $sum: 1 } } },
  ]);
  const map = Object.fromEntries(rows.map((r) => [r._id, r.n]));
  return labels.map((l) => ({ label: l.slice(5), value: map[l] || 0 }));
}

// GET /dashboard  - numbers and charts for the signed-in user's role
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { role } = req.user;

    if (role === 'admin') {
      const [roles, orgs, needStatus, pledgeStatus, units, perDay, byCategory] = await Promise.all([
        countBy(User, 'role'),
        countBy(Organization, 'status'),
        countBy(Need, 'status'),
        countBy(Pledge, 'status'),
        unitTotals(),
        pledgesLast7Days(),
        Need.aggregate([
          { $match: { status: { $ne: 'closed' } } },
          { $group: { _id: '$category', received: { $sum: '$quantityReceived' } } },
        ]),
      ]);
      return res.json({
        role,
        tiles: [
          { label: 'Users', value: sum(roles) },
          { label: 'Verified organizations', value: orgs.verified || 0 },
          { label: 'Waiting for verification', value: orgs.pending || 0 },
          { label: 'Open needs', value: (needStatus.open || 0) + (needStatus.partially_pledged || 0) },
          { label: 'Pledges', value: sum(pledgeStatus) },
          { label: 'Units received', value: units.received },
        ],
        charts: [
          { title: 'Pledges by status', bars: toBars(pledgeStatus, PLEDGE_ORDER) },
          { title: 'Needs by status', bars: toBars(needStatus, NEED_ORDER) },
          {
            title: 'Units received by category',
            bars: byCategory.map((c) => ({ label: pretty(c._id), value: c.received })),
          },
          { title: 'Organizations by status', bars: toBars(orgs, ['pending', 'verified', 'rejected']) },
          { title: 'New pledges, last 7 days', bars: perDay },
        ],
      });
    }

    if (role === 'org') {
      const match = { organization: req.user.organization };
      const [needStatus, pledgeStatus, units, perDay] = await Promise.all([
        countBy(Need, 'status', match),
        countBy(Pledge, 'status', match),
        unitTotals(match),
        pledgesLast7Days(match),
      ]);
      return res.json({
        role,
        tiles: [
          { label: 'Needs posted', value: sum(needStatus) },
          { label: 'Units requested', value: units.requested },
          { label: 'Units pledged', value: units.pledged },
          { label: 'Units received', value: units.received },
          { label: 'Waiting for your scan', value: pledgeStatus.delivered || 0 },
          { label: 'Offers to review', value: pledgeStatus.offered || 0 },
        ],
        charts: [
          {
            title: 'Progress in units',
            bars: [
              { label: 'requested', value: units.requested },
              { label: 'pledged', value: units.pledged },
              { label: 'received', value: units.received },
            ],
          },
          { title: 'Needs by status', bars: toBars(needStatus, NEED_ORDER) },
          { title: 'Pledges by status', bars: toBars(pledgeStatus, PLEDGE_ORDER) },
          { title: 'New pledges, last 7 days', bars: perDay },
        ],
      });
    }

    // donor
    const match = { donor: req.user._id };
    const [pledgeStatus, perDay, active, received, helped] = await Promise.all([
      countBy(Pledge, 'status', match),
      pledgesLast7Days(match),
      Pledge.aggregate([
        { $match: { ...match, status: { $nin: ['cancelled', 'declined'] } } },
        { $group: { _id: null, units: { $sum: '$quantity' } } },
      ]),
      Pledge.aggregate([
        { $match: { ...match, status: 'received' } },
        { $group: { _id: null, units: { $sum: '$quantity' } } },
      ]),
      Pledge.distinct('organization', { ...match, status: 'received' }),
    ]);
    return res.json({
      role,
      tiles: [
        { label: 'Pledges made', value: sum(pledgeStatus) },
        { label: 'Units pledged', value: active[0] ? active[0].units : 0 },
        { label: 'Units received', value: received[0] ? received[0].units : 0 },
        { label: 'Organizations helped', value: helped.length },
        {
          label: 'In progress',
          value: (pledgeStatus.offered || 0) + (pledgeStatus.pledged || 0) + (pledgeStatus.collected || 0) + (pledgeStatus.delivered || 0),
        },
      ],
      charts: [
        { title: 'My pledges by status', bars: toBars(pledgeStatus, PLEDGE_ORDER) },
        { title: 'My pledges, last 7 days', bars: perDay },
      ],
    });
  })
);

module.exports = router;