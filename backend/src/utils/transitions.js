// Which status changes a donor may make, and the date field each one stamps.
// 'accepted' and 'declined' are done by the organization, 'received' by the QR scan.
const DONOR_MOVES = {
  offered: ['cancelled'],
  pledged: ['collected', 'cancelled'],
  collected: ['delivered', 'cancelled'],
  delivered: [],
  received: [],
  cancelled: [],
  declined: [],
};

const STAMP = {
  collected: 'collectedAt',
  delivered: 'deliveredAt',
  cancelled: 'cancelledAt',
};

const canDonorMove = (from, to) => (DONOR_MOVES[from] || []).includes(to);

module.exports = { canDonorMove, STAMP };