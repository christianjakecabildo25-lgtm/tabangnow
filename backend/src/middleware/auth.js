const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Organization = require('../models/Organization');

// Checks the login token and puts the user in req.user.
async function auth(req, res, next) {
  try {
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub);
    if (!user || !user.isActive) return res.status(401).json({ message: 'Invalid session' });
    req.user = user;
    return next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

// Role-Based Access Control: only the listed roles may continue.
const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ message: 'Forbidden' });

// Only representatives whose organization is verified may continue.
async function requireVerifiedOrg(req, res, next) {
  try {
    const org = req.user.organization ? await Organization.findById(req.user.organization) : null;
    if (!org || org.status !== 'verified') {
      return res.status(403).json({ message: 'Your organization has not been verified yet' });
    }
    req.org = org;
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { auth, requireRole, requireVerifiedOrg };