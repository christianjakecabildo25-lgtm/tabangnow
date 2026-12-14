const express = require('express');
const { query } = require('express-validator');
const AuditLog = require('../models/AuditLog');
const { auth, requireRole } = require('../middleware/auth');
const { asyncHandler, validate } = require('../middleware/common');

const router = express.Router();
router.use(auth, requireRole('admin'));

// GET /audit?entityType=pledge&entityId=...&action=...&page=1  - admin only, newest first
router.get(
  '/',
  [
    query('entityType').optional().isIn(['user', 'organization', 'need', 'pledge']),
    query('entityId').optional().isMongoId(),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30));
    const filter = {};
    if (req.query.entityType) filter.entityType = req.query.entityType;
    if (req.query.entityId) filter.entityId = req.query.entityId;
    if (req.query.action) filter.action = String(req.query.action);

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .populate('actor', 'name email')
        .sort({ timestamp: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      AuditLog.countDocuments(filter),
    ]);
    res.json({ logs, page, limit, total });
  })
);

module.exports = router;