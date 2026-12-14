const express = require('express');
const mongoose = require('mongoose');
const { body, param } = require('express-validator');
const Need = require('../models/Need');
const { auth, requireRole, requireVerifiedOrg } = require('../middleware/auth');
const { asyncHandler, validate } = require('../middleware/common');
const { logAudit } = require('../utils/audit');
const { computeNeedStatus } = require('../utils/needStatus');

const router = express.Router();
router.use(auth);

const CATEGORIES = ['food', 'clothing', 'school_supplies', 'other'];

const needRules = [
  body('title').trim().isLength({ min: 3, max: 150 }),
  body('category').isIn(CATEGORIES),
  body('itemName').trim().isLength({ min: 1, max: 100 }),
  body('unit').trim().isLength({ min: 1, max: 30 }),
  body('quantityRequested').isInt({ min: 1, max: 100000 }).toInt(),
  body('deadline')
    .isISO8601()
    .custom((v) => new Date(v) > new Date())
    .withMessage('Deadline must be in the future'),
];

// GET /needs/stats  - totals for the community progress card
router.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const [row] = await Need.aggregate([
      { $match: { status: { $ne: 'closed' } } },
      {
        $group: {
          _id: null,
          needs: { $sum: 1 },
          fulfilled: { $sum: { $cond: [{ $eq: ['$status', 'fulfilled'] }, 1, 0] } },
          requested: { $sum: '$quantityRequested' },
          pledged: { $sum: '$quantityPledged' },
          received: { $sum: '$quantityReceived' },
        },
      },
    ]);
    const s = row || { needs: 0, fulfilled: 0, requested: 0, pledged: 0, received: 0 };
    res.json({
      needs: s.needs,
      fulfilled: s.fulfilled,
      unitsRequested: s.requested,
      unitsPledged: s.pledged,
      unitsReceived: s.received,
      unitsShort: Math.max(0, s.requested - s.pledged),
    });
  })
);

// GET /needs/mine  - the signed-in organization's own needs
router.get(
  '/mine',
  requireRole('org'),
  asyncHandler(async (req, res) => {
    const needs = await Need.find({ organization: req.user.organization }).sort({ createdAt: -1 });
    res.json({ needs });
  })
);

// GET /needs  - open needs from verified organizations (search, filter, pages)
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { category, status, organization, q } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));

    const filter = {};
    filter.status = status ? String(status) : { $in: ['open', 'partially_pledged'] };
    if (category) filter.category = String(category);
    if (organization && mongoose.isValidObjectId(organization)) filter.organization = organization;
    if (q) {
      const safe = String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 60);
      filter.$or = [{ title: new RegExp(safe, 'i') }, { itemName: new RegExp(safe, 'i') }];
    }

    const [needs, total] = await Promise.all([
      Need.find(filter)
        .populate('organization', 'name type address status')
        .sort({ deadline: 1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Need.countDocuments(filter),
    ]);
    // Show only needs that belong to verified organizations
    const visible = needs.filter((n) => n.organization && n.organization.status === 'verified');
    res.json({ needs: visible, page, limit, total });
  })
);

// GET /needs/:id
router.get(
  '/:id',
  [param('id').isMongoId()],
  validate,
  asyncHandler(async (req, res) => {
    const need = await Need.findById(req.params.id).populate(
      'organization',
      'name type address contactNumber status'
    );
    if (!need) return res.status(404).json({ message: 'Need not found' });
    return res.json({ need });
  })
);

// POST /needs  - verified organizations only
router.post(
  '/',
  requireRole('org'),
  requireVerifiedOrg,
  needRules,
  validate,
  asyncHandler(async (req, res) => {
    const { title, category, itemName, description, unit, quantityRequested, dropOffAddress, deadline } =
      req.body;
    const need = await Need.create({
      organization: req.org._id,
      createdBy: req.user._id,
      title,
      category,
      itemName,
      description,
      unit,
      quantityRequested,
      dropOffAddress: dropOffAddress || req.org.address,
      deadline,
    });
    await logAudit({
      entityType: 'need',
      entityId: need._id,
      action: 'need.posted',
      toStatus: need.status,
      actor: req.user,
      meta: { itemName, quantityRequested },
    });
    res.status(201).json({ need });
  })
);

// Finds a need and makes sure it belongs to the signed-in organization
async function loadOwnNeed(req, res) {
  const need = await Need.findById(req.params.id);
  if (!need) {
    res.status(404).json({ message: 'Need not found' });
    return null;
  }
  if (String(need.organization) !== String(req.user.organization)) {
    res.status(403).json({ message: 'Forbidden' });
    return null;
  }
  return need;
}

// PUT /needs/:id  - update your own need
router.put(
  '/:id',
  requireRole('org'),
  [
    param('id').isMongoId(),
    body('title').optional().trim().isLength({ min: 3, max: 150 }),
    body('quantityRequested').optional().isInt({ min: 1, max: 100000 }).toInt(),
    body('deadline').optional().isISO8601(),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const need = await loadOwnNeed(req, res);
    if (!need) return undefined;
    if (need.status === 'closed') return res.status(409).json({ message: 'Need is closed' });

    if (req.body.quantityRequested !== undefined && req.body.quantityRequested < need.quantityPledged) {
      return res
        .status(409)
        .json({ message: `Quantity cannot be lower than the ${need.quantityPledged} already pledged` });
    }

    const from = need.status;
    ['title', 'description', 'dropOffAddress', 'quantityRequested', 'deadline'].forEach((f) => {
      if (req.body[f] !== undefined) need[f] = req.body[f];
    });
    need.status = computeNeedStatus(need);
    await need.save();

    await logAudit({
      entityType: 'need',
      entityId: need._id,
      action: 'need.updated',
      fromStatus: from,
      toStatus: need.status,
      actor: req.user,
    });
    return res.json({ need });
  })
);

// DELETE /needs/:id  - closes the need (history is kept)
router.delete(
  '/:id',
  requireRole('org'),
  [param('id').isMongoId()],
  validate,
  asyncHandler(async (req, res) => {
    const need = await loadOwnNeed(req, res);
    if (!need) return undefined;
    const from = need.status;
    need.status = 'closed';
    await need.save();
    await logAudit({
      entityType: 'need',
      entityId: need._id,
      action: 'need.closed',
      fromStatus: from,
      toStatus: 'closed',
      actor: req.user,
    });
    return res.json({ need });
  })
);

module.exports = router;