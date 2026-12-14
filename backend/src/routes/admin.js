const express = require('express');
const bcrypt = require('bcryptjs');
const { body, param, query } = require('express-validator');
const User = require('../models/User');
const Organization = require('../models/Organization');
const Need = require('../models/Need');
const Pledge = require('../models/Pledge');
const AuditLog = require('../models/AuditLog');
const Notification = require('../models/Notification');
const { auth, requireRole } = require('../middleware/auth');
const { asyncHandler, validate } = require('../middleware/common');
const { logAudit } = require('../utils/audit');
const { notify } = require('../utils/notify');

const router = express.Router();
router.use(auth, requireRole('admin')); // every route in this file is for administrators only

const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 60);
const paging = (req) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30));
  return { page, limit };
};

/* ------------------------------------------------------------------ users */

// GET /admin/users?role=donor&q=name&page=1
router.get(
  '/users',
  [query('role').optional().isIn(['admin', 'org', 'donor'])],
  validate,
  asyncHandler(async (req, res) => {
    const { page, limit } = paging(req);
    const filter = {};
    if (req.query.role) filter.role = req.query.role;
    if (req.query.q) {
      const rx = new RegExp(escapeRegex(req.query.q), 'i');
      filter.$or = [{ name: rx }, { email: rx }];
    }
    const [users, total] = await Promise.all([
      User.find(filter)
        .populate('organization', 'name status')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      User.countDocuments(filter),
    ]);
    res.json({ users, page, limit, total });
  })
);

// POST /admin/users  - create another administrator
router.post(
  '/users',
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name is required'),
    body('email').trim().isEmail().withMessage('A valid email is required').normalizeEmail(),
    body('password').isLength({ min: 8, max: 72 }).withMessage('Password must be 8-72 characters'),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const { name, email, password } = req.body;
    if (await User.findOne({ email })) {
      return res.status(409).json({ message: 'Email is already registered' });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, passwordHash, role: 'admin' });
    await logAudit({
      entityType: 'user',
      entityId: user._id,
      action: 'user.admin_created',
      actor: req.user,
      meta: { email },
    });
    res.status(201).json({ user });
  })
);

// PATCH /admin/users/:id/active  { isActive: true | false }
router.patch(
  '/users/:id/active',
  [param('id').isMongoId(), body('isActive').isBoolean().withMessage('isActive must be true or false').toBoolean()],
  validate,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (String(user._id) === String(req.user._id)) {
      return res.status(409).json({ message: 'You cannot deactivate your own account' });
    }
    if (user.isActive === req.body.isActive) {
      return res.status(409).json({ message: `Account is already ${user.isActive ? 'active' : 'deactivated'}` });
    }
    user.isActive = req.body.isActive;
    await user.save();
    await logAudit({
      entityType: 'user',
      entityId: user._id,
      action: user.isActive ? 'user.reactivated' : 'user.deactivated',
      actor: req.user,
      meta: { email: user.email },
    });
    res.json({ user });
  })
);

// PATCH /admin/users/:id/password  { newPassword }  - the password is never written to the audit trail
router.patch(
  '/users/:id/password',
  [
    param('id').isMongoId(),
    body('newPassword').isLength({ min: 8, max: 72 }).withMessage('Password must be 8-72 characters'),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    user.passwordHash = await bcrypt.hash(req.body.newPassword, 12);
    await user.save();
    await logAudit({
      entityType: 'user',
      entityId: user._id,
      action: 'user.password_reset',
      actor: req.user,
      meta: { email: user.email },
    });
    await notify(user._id, {
      title: 'Password changed',
      body: 'An administrator changed your password. Use the new password the next time you log in.',
      data: { type: 'account' },
    });
    res.json({ message: 'Password updated' });
  })
);

/* ---------------------------------------------------------- organizations */

async function changeOrgStatus(req, res, { from, to, action, title, bodyText, setReason }) {
  const org = await Organization.findOneAndUpdate(
    { _id: req.params.id, status: from },
    { status: to, ...(setReason ? { suspensionReason: req.body.reason } : { suspensionReason: '' }) },
    { new: true }
  );
  if (!org) {
    const existing = await Organization.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Organization not found' });
    return res.status(409).json({ message: `Only a ${from} organization can be changed this way (it is ${existing.status})` });
  }
  await logAudit({
    entityType: 'organization',
    entityId: org._id,
    action,
    fromStatus: from,
    toStatus: to,
    actor: req.user,
    meta: setReason ? { reason: req.body.reason } : {},
  });
  await notify(org.representative, { title, body: bodyText(org), data: { type: 'organization' } });
  return res.json({ organization: org });
}

// PATCH /admin/organizations/:id/suspend  { reason }
router.patch(
  '/organizations/:id/suspend',
  [param('id').isMongoId(), body('reason').trim().isLength({ min: 3, max: 500 }).withMessage('Give a reason of at least 3 characters')],
  validate,
  asyncHandler((req, res) =>
    changeOrgStatus(req, res, {
      from: 'verified',
      to: 'suspended',
      action: 'organization.suspended',
      title: 'Organization suspended',
      bodyText: (org) => `${org.name} was suspended: ${req.body.reason}`,
      setReason: true,
    })
  )
);

// PATCH /admin/organizations/:id/reinstate
router.patch(
  '/organizations/:id/reinstate',
  [param('id').isMongoId()],
  validate,
  asyncHandler((req, res) =>
    changeOrgStatus(req, res, {
      from: 'suspended',
      to: 'verified',
      action: 'organization.reinstated',
      title: 'Organization reinstated',
      bodyText: (org) => `${org.name} is verified again. You can post needs and receive donations.`,
      setReason: false,
    })
  )
);

/* ------------------------------------------------------ needs and pledges */

// GET /admin/needs?status=open&q=rice&page=1  - every need, including closed and expired
router.get(
  '/needs',
  asyncHandler(async (req, res) => {
    const { page, limit } = paging(req);
    const filter = {};
    if (req.query.status) filter.status = String(req.query.status);
    if (req.query.q) {
      const rx = new RegExp(escapeRegex(req.query.q), 'i');
      filter.$or = [{ title: rx }, { itemName: rx }];
    }
    const [needs, total] = await Promise.all([
      Need.find(filter)
        .populate('organization', 'name status')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Need.countDocuments(filter),
    ]);
    res.json({ needs, page, limit, total });
  })
);

// PATCH /admin/needs/:id/close  { reason }  - take down a wrong or abusive post (history is kept)
router.patch(
  '/needs/:id/close',
  [param('id').isMongoId(), body('reason').trim().isLength({ min: 3, max: 500 }).withMessage('Give a reason of at least 3 characters')],
  validate,
  asyncHandler(async (req, res) => {
    const existing = await Need.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Need not found' });
    if (existing.status === 'closed') return res.status(409).json({ message: 'Need is already closed' });

    const from = existing.status;
    // The old status is part of the filter, so two quick clicks close it only once
    const need = await Need.findOneAndUpdate({ _id: existing._id, status: from }, { status: 'closed' }, { new: true });
    if (!need) return res.status(409).json({ message: 'This need was just changed. Please refresh.' });

    await logAudit({
      entityType: 'need',
      entityId: need._id,
      action: 'need.closed_by_admin',
      fromStatus: from,
      toStatus: 'closed',
      actor: req.user,
      meta: { reason: req.body.reason },
    });
    await notify(need.createdBy, {
      title: 'A need was closed by an administrator',
      body: `"${need.title}" was closed: ${req.body.reason}`,
      data: { type: 'need', needId: String(need._id) },
    });
    res.json({ need });
  })
);

// GET /admin/pledges?status=delivered&page=1  - every pledge and donation offer
router.get(
  '/pledges',
  asyncHandler(async (req, res) => {
    const { page, limit } = paging(req);
    const filter = {};
    if (req.query.status) filter.status = String(req.query.status);
    const [pledges, total] = await Promise.all([
      Pledge.find(filter)
        .populate('donor', 'name email')
        .populate('organization', 'name')
        .populate('need', 'title itemName unit')
        .populate('forNeed', 'title')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Pledge.countDocuments(filter),
    ]);
    res.json({ pledges, page, limit, total });
  })
);

/* ---------------------------------------------------------------- reports */

// GET /admin/reports  - one row per organization
router.get(
  '/reports',
  asyncHandler(async (_req, res) => {
    const [orgs, needRows, pledgeRows] = await Promise.all([
      Organization.find().select('name status').sort({ name: 1 }).limit(500),
      Need.aggregate([
        {
          $group: {
            _id: '$organization',
            needs: { $sum: 1 },
            requested: { $sum: '$quantityRequested' },
            pledged: { $sum: '$quantityPledged' },
            received: { $sum: '$quantityReceived' },
          },
        },
      ]),
      Pledge.aggregate([{ $group: { _id: { org: '$organization', status: '$status' }, count: { $sum: 1 } } }]),
    ]);

    const needsBy = new Map(needRows.map((r) => [String(r._id), r]));
    const pledgesBy = new Map();
    pledgeRows.forEach((r) => {
      const key = String(r._id.org);
      if (!pledgesBy.has(key)) pledgesBy.set(key, {});
      pledgesBy.get(key)[r._id.status] = r.count;
    });

    const rows = orgs.map((o) => {
      const n = needsBy.get(String(o._id)) || {};
      const p = pledgesBy.get(String(o._id)) || {};
      const totalPledges = Object.values(p).reduce((a, b) => a + b, 0);
      return {
        organizationId: o._id,
        name: o.name,
        status: o.status,
        needs: n.needs || 0,
        unitsRequested: n.requested || 0,
        unitsPledged: n.pledged || 0,
        unitsReceived: n.received || 0,
        pledges: totalPledges,
        pledgesReceived: p.received || 0,
        offersWaiting: p.offered || 0,
        declined: p.declined || 0,
        cancelled: p.cancelled || 0,
      };
    });
    res.json({ generatedAt: new Date(), rows });
  })
);

// Spreadsheets run text that starts with = + - or @ as a formula, so those cells get a leading apostrophe
function csvCell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

// GET /admin/reports/audit.csv?entityType=pledge  - the audit trail as a CSV file (newest 5000 rows)
router.get(
  '/reports/audit.csv',
  [query('entityType').optional().isIn(['user', 'organization', 'need', 'pledge'])],
  validate,
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.entityType) filter.entityType = req.query.entityType;
    const logs = await AuditLog.find(filter).populate('actor', 'name email').sort({ timestamp: -1 }).limit(5000);

    const header = ['timestamp', 'entityType', 'entityId', 'action', 'fromStatus', 'toStatus', 'actorRole', 'actorName', 'actorEmail', 'details'];
    const lines = [header.map(csvCell).join(',')];
    logs.forEach((l) => {
      lines.push(
        [
          l.timestamp.toISOString(),
          l.entityType,
          l.entityId,
          l.action,
          l.fromStatus,
          l.toStatus,
          l.actorRole,
          l.actor && l.actor.name,
          l.actor && l.actor.email,
          Object.keys(l.meta || {}).length ? JSON.stringify(l.meta) : '',
        ]
          .map(csvCell)
          .join(',')
      );
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="tabangnow-audit.csv"');
    res.send(lines.join('\r\n'));
  })
);

/* ---------------------------------------------------------- announcements */

// POST /admin/announcements  { audience: all | donor | org, title, body }
router.post(
  '/announcements',
  [
    body('audience').isIn(['all', 'donor', 'org']).withMessage('Choose who receives it'),
    body('title').trim().isLength({ min: 3, max: 120 }).withMessage('Title must be 3-120 characters'),
    body('body').trim().isLength({ min: 3, max: 400 }).withMessage('Message must be 3-400 characters'),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const { audience, title, body: text } = req.body;
    const roles = audience === 'all' ? ['donor', 'org'] : [audience];
    const users = await User.find({ role: { $in: roles }, isActive: true }).select('_id');

    if (users.length) {
      await Notification.insertMany(
        users.map((u) => ({ user: u._id, title, body: text, data: { type: 'announcement' } }))
      );
    }
    await logAudit({
      entityType: 'user',
      entityId: req.user._id,
      action: 'announcement.sent',
      actor: req.user,
      meta: { audience, title, recipients: users.length },
    });
    res.status(201).json({ recipients: users.length });
  })
);

module.exports = router;