const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const User = require('../models/User');
const Organization = require('../models/Organization');
const { auth } = require('../middleware/auth');
const { asyncHandler, validate } = require('../middleware/common');
const { logAudit } = require('../utils/audit');

const router = express.Router();

const signToken = (user) =>
  jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

// POST /api/v1/auth/register
router.post(
  '/register',
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name is required'),
    body('email').trim().isEmail().withMessage('A valid email is required').normalizeEmail(),
    body('password').isLength({ min: 8, max: 72 }).withMessage('Password must be 8-72 characters'),
    body('role').isIn(['donor', 'org']).withMessage('Role must be donor or org'),
    body('organization.name')
      .if(body('role').equals('org'))
      .trim()
      .notEmpty()
      .withMessage('Organization name is required'),
    body('organization.address')
      .if(body('role').equals('org'))
      .trim()
      .notEmpty()
      .withMessage('Organization address is required'),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const { name, email, password, role, organization } = req.body;

    if (await User.findOne({ email })) {
      return res.status(409).json({ message: 'Email is already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, passwordHash, role });
    await logAudit({ entityType: 'user', entityId: user._id, action: 'user.registered', actor: user });

    // An organization starts as "pending" until an administrator verifies it.
    if (role === 'org') {
      const org = await Organization.create({
        name: organization.name,
        type: organization.type,
        address: organization.address,
        contactNumber: organization.contactNumber,
        description: organization.description,
        representative: user._id,
      });
      user.organization = org._id;
      await user.save();
      await logAudit({
        entityType: 'organization',
        entityId: org._id,
        action: 'organization.submitted',
        toStatus: 'pending',
        actor: user,
      });
    }

    return res.status(201).json({ token: signToken(user), user });
  })
);

// POST /api/v1/auth/login
router.post(
  '/login',
  [body('email').trim().isEmail().normalizeEmail(), body('password').notEmpty()],
  validate,
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select('+passwordHash');
    const ok = user && user.isActive && (await bcrypt.compare(password, user.passwordHash));
    // One message for both cases, so nobody can tell which emails exist
    if (!ok) return res.status(401).json({ message: 'Invalid email or password' });
    return res.json({ token: signToken(user), user });
  })
);

// GET /api/v1/auth/me  (needs a valid token)
router.get(
  '/me',
  auth,
  asyncHandler(async (req, res) => {
    const org = req.user.organization ? await Organization.findById(req.user.organization) : null;
    res.json({ user: req.user, organization: org });
  })
);

module.exports = router;