const { validationResult } = require('express-validator');

// Lets async route functions send their errors to the error handler.
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Stops the request with a 422 message when the input rules fail.
function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  return res.status(422).json({
    message: 'Validation failed',
    errors: result.array().map((e) => ({ field: e.path, message: e.msg })),
  });
}

// Removes keys that start with "$" or contain "." (blocks NoSQL injection).
function stripKeys(value) {
  if (Array.isArray(value)) return value.map(stripKeys);
  if (value && typeof value === 'object') {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith('$') || k.includes('.')) continue;
      clean[k] = stripKeys(v);
    }
    return clean;
  }
  return value;
}

function sanitize(req, _res, next) {
  if (req.body) req.body = stripKeys(req.body);
  next();
}

function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid identifier' });
  if (err.name === 'ValidationError') return res.status(422).json({ message: err.message });
  if (err.code === 11000) return res.status(409).json({ message: 'Record already exists' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  return res.status(status).json({ message: status >= 500 ? 'Internal server error' : err.message });
}

module.exports = { asyncHandler, validate, sanitize, notFound, errorHandler };