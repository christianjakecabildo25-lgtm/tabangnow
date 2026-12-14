// Works out a need's status from its quantities and deadline.
// 'closed' is set by the organization and is never overwritten.
function computeNeedStatus(need, now = new Date()) {
  if (need.status === 'closed') return 'closed';
  const requested = need.quantityRequested || 0;
  const pledged = need.quantityPledged || 0;
  const received = need.quantityReceived || 0;

  if (requested > 0 && received >= requested) return 'fulfilled';
  if (need.deadline && new Date(need.deadline) < now) return 'expired';
  if (requested > 0 && pledged >= requested) return 'fully_pledged';
  if (pledged > 0) return 'partially_pledged';
  return 'open';
}

module.exports = { computeNeedStatus };