const express = require('express');
const { body, param } = require('express-validator');
const Organization = require('../models/Organization');
const { auth, requireRole } = require('../middleware/auth');
const { asyncHandler, validate } = require('../middleware/common');
const { notify } = require('../utils/notify');
const { logAudit } = require('../utils/audit');

const router = express.Router();
router.use(auth); // every route below needs a login token

// GET /organizations/mine  - the representative's own organization
router.get(
  '/mine',
  requireRole('org'),
  asyncHandler(async (req, res) => {
    const organization = await Organization.findById(req.user.organization);
    res.json({ organization });
  })
);

// PUT /organizations/mine  - update details (a rejected organization goes back to pending)
router.put(
  '/mine',
  requireRole('org'),
  [body('name').optional().trim().notEmpty(), body('address').optional().trim().notEmpty()],
  validate,
  asyncHandler(async (req, res) => {
    const org = await Organization.findById(req.user.organization);
    ['name', 'type', 'address', 'contactNumber', 'description'].forEach((f) => {
      if (req.body[f] !== undefined) org[f] = req.body[f];
    });
    if (org.status === 'rejected') {
      org.status = 'pending';
      org.rejectionReason = '';
      await logAudit({
        entityType: 'organization',
        entityId: org._id,
        action: 'organization.resubmitted',
        fromStatus: 'rejected',
        toStatus: 'pending',
        actor: req.user,
      });
    }
    await org.save();
    res.json({ organization: org });
  })
);

// GET /organizations  - admins see all (filter with ?status=), everyone else sees verified only
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = req.user.role === 'admin' ? {} : { status: 'verified' };
    if (req.user.role === 'admin' && req.query.status) filter.status = String(req.query.status);
    const organizations = await Organization.find(filter)
      .populate('representative', 'name email')
      .sort({ createdAt: -1 })
      .limit(200);
    res.json({ organizations });
  })
);

// GET /organizations/:id
router.get(
  '/:id',
  [param('id').isMongoId()],
  validate,
  asyncHandler(async (req, res) => {
    const org = await Organization.findById(req.params.id).populate('representative', 'name email');
    if (!org) return res.status(404).json({ message: 'Organization not found' });
    const isOwner = String(req.user.organization) === String(org._id);
    if (org.status !== 'verified' && req.user.role !== 'admin' && !isOwner) {
      return res.status(404).json({ message: 'Organization not found' });
    }
    return res.json({ organization: org });
  })
);

// Shared by verify and reject
async function review(req, res, to) {
  const org = await Organization.findById(req.params.id);
  if (!org) return res.status(404).json({ message: 'Organization not found' });
  if (org.status === to) return res.status(409).json({ message: `Organization is already ${to}` });

  const from = org.status;
  org.status = to;
  org.verifiedBy = req.user._id;
  org.verifiedAt = new Date();
  org.rejectionReason = to === 'rejected' ? req.body.reason || '' : '';
  await org.save();

  await logAudit({
    entityType: 'organization',
    entityId: org._id,
    action: to === 'verified' ? 'organization.verified' : 'organization.rejected',
    fromStatus: from,
    toStatus: to,
    actor: req.user,
    meta: to === 'rejected' ? { reason: org.rejectionReason } : {},
  });
  await notify(org.representative, {
    title: to === 'verified' ? 'Organization verified' : 'Verification rejected',
    body:
      to === 'verified'
        ? `${org.name} is verified. You can now post needs.`
        : `${org.name} was rejected: ${org.rejectionReason}`,
    data: { type: 'organization' },
  });
  return res.json({ organization: org });
}

// PATCH /organizations/:id/verify  (admin only)
router.patch(
  '/:id/verify',
  requireRole('admin'),
  [param('id').isMongoId()],
  validate,
  asyncHandler((req, res) => review(req, res, 'verified'))
);

// PATCH /organizations/:id/reject  (admin only, a reason is required)
router.patch(
  '/:id/reject',
  requireRole('admin'),
  [param('id').isMongoId(), body('reason').trim().isLength({ min: 3, max: 500 })],
  validate,
  asyncHandler((req, res) => review(req, res, 'rejected'))
);

module.exports = router;