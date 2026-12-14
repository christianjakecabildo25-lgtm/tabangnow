const AuditLog = require('../models/AuditLog');

// Adds one permanent entry to the audit trail.
async function logAudit({ entityType, entityId, action, fromStatus, toStatus, actor, meta }) {
  return AuditLog.create({
    entityType,
    entityId,
    action,
    fromStatus: fromStatus || null,
    toStatus: toStatus || null,
    actor: actor ? actor._id : null,
    actorRole: actor ? actor.role : 'system',
    meta: meta || {},
  });
}

module.exports = { logAudit };