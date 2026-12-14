const express = require('express');
const { body, param } = require('express-validator');
const Need = require('../models/Need');
const Pledge = require('../models/Pledge');
const Organization = require('../models/Organization');
const { auth, requireRole } = require('../middleware/auth');
const { asyncHandler, validate } = require('../middleware/common');
const { logAudit } = require('../utils/audit');
const { computeNeedStatus } = require('../utils/needStatus');
const { canDonorMove, STAMP } = require('../utils/transitions');
const { notify } = require('../utils/notify');
const { buildPayload, parsePayload, verifyToken } = require('../utils/qr');

const router = express.Router();

// Recalculates a need's status after its quantities changed
async function refreshNeedStatus(need) {
  const next = computeNeedStatus(need);
  if (next !== need.status) {
    need.status = next;
    await need.save();
  }
}

// POST /needs/:needId/pledges  - a donor pledges part or all of a need
router.post(
  '/needs/:needId/pledges',
  auth,
  requireRole('donor'),
  [
    param('needId').isMongoId(),
    body('quantity').isInt({ min: 1, max: 100000 }).toInt(),
    body('note').optional().trim().isLength({ max: 500 }),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const { quantity, note } = req.body;

    const target = await Need.findById(req.params.needId);
    if (!target) return res.status(404).json({ message: 'Need not found' });

    const org = await Organization.findById(target.organization);
    if (!org || org.status !== 'verified') {
      return res.status(403).json({ message: 'This organization is not verified' });
    }

    // Atomic reservation: the filter and the increment happen in ONE database
    // operation, so two donors can never both take the last units.
    const need = await Need.findOneAndUpdate(
      {
        _id: target._id,
        status: { $in: ['open', 'partially_pledged'] },
        deadline: { $gt: new Date() },
        $expr: { $lte: [{ $add: ['$quantityPledged', quantity] }, '$quantityRequested'] },
      },
      { $inc: { quantityPledged: quantity } },
      { new: true }
    );

    if (!need) {
      const fresh = await Need.findById(target._id);
      const left = fresh ? Math.max(0, fresh.quantityRequested - fresh.quantityPledged) : 0;
      return res.status(409).json({
        message:
          fresh && ['open', 'partially_pledged'].includes(fresh.status) && fresh.deadline > new Date()
            ? `Only ${left} ${fresh.unit} still needed`
            : 'This need is no longer accepting pledges',
      });
    }

    let pledge;
    try {
      pledge = await Pledge.create({
        need: need._id,
        organization: need.organization,
        donor: req.user._id,
        itemName: need.itemName,
        unit: need.unit,
        quantity,
        note,
      });
    } catch (err) {
      // Give the reserved units back if saving the pledge failed
      await Need.updateOne({ _id: need._id }, { $inc: { quantityPledged: -quantity } });
      throw err;
    }

    await refreshNeedStatus(need);
    await logAudit({
      entityType: 'pledge',
      entityId: pledge._id,
      action: 'pledge.created',
      toStatus: 'pledged',
      actor: req.user,
      meta: { need: need._id, quantity },
    });
    await notify(org.representative, {
      title: 'New pledge',
      body: `${req.user.name} pledged ${quantity} ${need.unit} of ${need.itemName}`,
      data: { type: 'pledge', pledgeId: String(pledge._id) },
    });
    return res.status(201).json({ pledge, need });
  })
);

// POST /donations  - a donor offers anything to a verified organization (optionally for one of its requests)
router.post(
  '/donations',
  auth,
  requireRole('donor'),
  [
    body('organization').isMongoId(),
    body('forNeed').optional({ nullable: true }).isMongoId(),
    body('itemName').trim().isLength({ min: 1, max: 100 }).withMessage('Enter what you want to donate'),
    body('unit').trim().isLength({ min: 1, max: 30 }).withMessage('Enter a unit, for example pcs, kg or boxes'),
    body('quantity').isInt({ min: 1, max: 100000 }).toInt(),
    body('note').optional().trim().isLength({ max: 500 }),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const { organization, forNeed, itemName, unit, quantity, note } = req.body;
    const org = await Organization.findById(organization);
    if (!org || org.status !== 'verified') {
      return res.status(404).json({ message: 'Organization not found' });
    }

    // If the offer answers a request, that request must belong to this organization
    let request = null;
    if (forNeed) {
      request = await Need.findById(forNeed);
      if (!request || String(request.organization) !== String(org._id)) {
        return res.status(400).json({ message: 'That request does not belong to this organization' });
      }
    }

    const pledge = await Pledge.create({
      organization: org._id,
      forNeed: request ? request._id : null,
      donor: req.user._id,
      itemName,
      unit,
      quantity,
      note,
      status: 'offered',
    });

    await logAudit({
      entityType: 'pledge',
      entityId: pledge._id,
      action: 'pledge.offered',
      toStatus: 'offered',
      actor: req.user,
      meta: { itemName, unit, quantity, forNeed: request ? request._id : null },
    });
    await notify(org.representative, {
      title: 'New donation offer',
      body: `${req.user.name} offers ${quantity} ${unit} of ${itemName}${
        request ? ` for your request "${request.title}"` : ''
      }. Accept or decline it.`,
      data: { type: 'pledge', pledgeId: String(pledge._id) },
    });
    return res.status(201).json({ pledge });
  })
);

// PATCH /pledges/:id/respond  - the organization accepts or declines a donation offer
router.patch(
  '/pledges/:id/respond',
  auth,
  requireRole('org'),
  [
    param('id').isMongoId(),
    body('action').isIn(['accept', 'decline']),
    body('reason')
      .if(body('action').equals('decline'))
      .trim()
      .isLength({ min: 3, max: 500 })
      .withMessage('Give a reason of at least 3 characters'),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const accept = req.body.action === 'accept';
    const update = accept
      ? { status: 'pledged', acceptedAt: new Date() }
      : { status: 'declined', declinedAt: new Date(), declineReason: req.body.reason };

    // Only an offer that is still 'offered' and belongs to this organization can be answered, once.
    const pledge = await Pledge.findOneAndUpdate(
      { _id: req.params.id, organization: req.user.organization, status: 'offered' },
      update,
      { new: true }
    );
    if (!pledge) {
      const existing = await Pledge.findOne({ _id: req.params.id, organization: req.user.organization });
      if (!existing) return res.status(404).json({ message: 'Offer not found' });
      return res.status(409).json({ message: `This offer is already ${existing.status}` });
    }

    await logAudit({
      entityType: 'pledge',
      entityId: pledge._id,
      action: accept ? 'pledge.accepted' : 'pledge.declined',
      fromStatus: 'offered',
      toStatus: pledge.status,
      actor: req.user,
      meta: accept ? {} : { reason: pledge.declineReason },
    });
    await notify(pledge.donor, {
      title: accept ? 'Donation accepted' : 'Donation declined',
      body: accept
        ? `Your offer of ${pledge.quantity} ${pledge.unit} of ${pledge.itemName} was accepted. You can bring it now.`
        : `Your offer of ${pledge.quantity} ${pledge.unit} of ${pledge.itemName} was declined: ${pledge.declineReason}`,
      data: { type: 'pledge', pledgeId: String(pledge._id) },
    });
    return res.json({ pledge });
  })
);

// GET /pledges/mine  - the donor's own pledges
router.get(
  '/pledges/mine',
  auth,
  requireRole('donor'),
  asyncHandler(async (req, res) => {
    const filter = { donor: req.user._id };
    if (req.query.status) filter.status = String(req.query.status);
    const pledges = await Pledge.find(filter)
      .populate('need', 'title itemName unit dropOffAddress deadline')
      .populate('forNeed', 'title')
      .populate('organization', 'name')
      .sort({ createdAt: -1 });
    res.json({ pledges });
  })
);

// GET /pledges/incoming  - pledges made to the signed-in organization
router.get(
  '/pledges/incoming',
  auth,
  requireRole('org'),
  asyncHandler(async (req, res) => {
    const filter = { organization: req.user.organization };
    if (req.query.status) filter.status = String(req.query.status);
    const pledges = await Pledge.find(filter)
      .populate('need', 'title itemName unit')
      .populate('forNeed', 'title')
      .populate('donor', 'name')
      .sort({ createdAt: -1 });
    res.json({ pledges });
  })
);

// GET /pledges/:id  - the donor, the receiving organization, or an admin
router.get(
  '/pledges/:id',
  auth,
  [param('id').isMongoId()],
  validate,
  asyncHandler(async (req, res) => {
    const pledge = await Pledge.findById(req.params.id)
      .populate('need', 'title itemName unit dropOffAddress deadline')
      .populate('forNeed', 'title')
      .populate('organization', 'name address')
      .populate('donor', 'name');
    if (!pledge) return res.status(404).json({ message: 'Pledge not found' });

    const isDonor = String(pledge.donor._id) === String(req.user._id);
    const isOrg = req.user.organization && String(pledge.organization._id) === String(req.user.organization);
    if (!isDonor && !isOrg && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Forbidden' });
    }
    return res.json({ pledge });
  })
);

// PATCH /pledges/:id/status  - donor moves it forward or cancels it
router.patch(
  '/pledges/:id/status',
  auth,
  requireRole('donor'),
  [param('id').isMongoId(), body('status').isIn(['collected', 'delivered', 'cancelled'])],
  validate,
  asyncHandler(async (req, res) => {
    const to = req.body.status;
    const existing = await Pledge.findOne({ _id: req.params.id, donor: req.user._id });
    if (!existing) return res.status(404).json({ message: 'Pledge not found' });

    const from = existing.status;
    if (!canDonorMove(from, to)) {
      return res.status(409).json({ message: `Cannot change a ${from} pledge to ${to}` });
    }

    // The status is part of the filter, so a double click or a second device
    // cannot apply the same move twice.
    const pledge = await Pledge.findOneAndUpdate(
      { _id: existing._id, donor: req.user._id, status: from },
      { status: to, [STAMP[to]]: new Date() },
      { new: true }
    );
    if (!pledge) return res.status(409).json({ message: 'This pledge was just changed. Please refresh.' });

    if (to === 'cancelled' && pledge.need) {
      const need = await Need.findByIdAndUpdate(
        pledge.need,
        { $inc: { quantityPledged: -pledge.quantity } },
        { new: true }
      );
      if (need) await refreshNeedStatus(need);
    }

    await logAudit({
      entityType: 'pledge',
      entityId: pledge._id,
      action: `pledge.${to}`,
      fromStatus: from,
      toStatus: to,
      actor: req.user,
    });
    if (to === 'delivered' || to === 'cancelled') {
      const target = await Organization.findById(pledge.organization);
      if (target) {
        await notify(target.representative, {
          title: to === 'delivered' ? 'Donation on its way' : 'Pledge cancelled',
          body:
            to === 'delivered'
              ? `${req.user.name} marked ${pledge.quantity} units as delivered. Scan their QR code to confirm.`
              : `${req.user.name} cancelled a pledge of ${pledge.quantity} units.`,
          data: { type: 'pledge', pledgeId: String(pledge._id) },
        });
      }
    }
    return res.json({ pledge });
  })
);

// GET /pledges/:id/qr  - the donor gets the text to show as a QR code
router.get(
  '/pledges/:id/qr',
  auth,
  requireRole('donor'),
  [param('id').isMongoId()],
  validate,
  asyncHandler(async (req, res) => {
    const pledge = await Pledge.findOne({ _id: req.params.id, donor: req.user._id });
    if (!pledge) return res.status(404).json({ message: 'Pledge not found' });
    if (!['collected', 'delivered'].includes(pledge.status)) {
      return res.status(409).json({ message: `A ${pledge.status} pledge has no active QR code` });
    }
    return res.json({ payload: buildPayload(pledge._id), status: pledge.status });
  })
);

// POST /pledges/receive  - the organization scans the QR and confirms receipt
router.post(
  '/pledges/receive',
  auth,
  requireRole('org'),
  [body('payload').isString().isLength({ min: 10, max: 200 })],
  validate,
  asyncHandler(async (req, res) => {
    const parsed = parsePayload(req.body.payload);
    if (!parsed || !verifyToken(parsed.pledgeId, parsed.token)) {
      return res.status(400).json({ message: 'Invalid QR code' });
    }

    const pledge = await Pledge.findById(parsed.pledgeId).populate('need', 'itemName unit');
    if (!pledge) return res.status(404).json({ message: 'Pledge not found' });
    if (String(pledge.organization) !== String(req.user.organization)) {
      return res.status(403).json({ message: 'This pledge is for a different organization' });
    }
    if (pledge.status === 'received') {
      return res.status(409).json({ message: 'This pledge was already received' });
    }
    if (pledge.status !== 'delivered') {
      return res.status(409).json({ message: `The donor has not marked this pledge delivered (it is ${pledge.status})` });
    }

    // delivered -> received happens once; a second scan finds nothing to update
    const done = await Pledge.findOneAndUpdate(
      { _id: pledge._id, status: 'delivered' },
      { status: 'received', receivedAt: new Date(), receivedBy: req.user._id },
      { new: true }
    );
    if (!done) return res.status(409).json({ message: 'This pledge was already received' });

    let need = null;
    if (pledge.need) {
      need = await Need.findByIdAndUpdate(
        pledge.need._id,
        { $inc: { quantityReceived: pledge.quantity } },
        { new: true }
      );
      if (need) await refreshNeedStatus(need);
    }

    await logAudit({
      entityType: 'pledge',
      entityId: done._id,
      action: 'pledge.received',
      fromStatus: 'delivered',
      toStatus: 'received',
      actor: req.user,
      meta: { method: 'qr', quantity: done.quantity },
    });
    await notify(done.donor, {
      title: 'Donation received',
      body: `Your pledge of ${done.quantity} ${done.unit || (pledge.need && pledge.need.unit) || ''} of ${done.itemName || (pledge.need && pledge.need.itemName) || 'items'} was received. Thank you!`,
      data: { type: 'pledge', pledgeId: String(done._id) },
    });
    return res.json({ pledge: done, need });
  })
);

module.exports = router;