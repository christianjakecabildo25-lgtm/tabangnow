const mongoose = require('mongoose');

const pledgeSchema = new mongoose.Schema(
  {
    // A pledge toward a listed need has a need. A free donation ("donate anything") has none.
    need: { type: mongoose.Schema.Types.ObjectId, ref: 'Need', default: null, index: true },
    // The request this offer answers (only a label for the organization; it does not change the need's counts)
    forNeed: { type: mongoose.Schema.Types.ObjectId, ref: 'Need', default: null, index: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    donor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // What is being given. Copied from the need for need pledges, typed by the donor for free donations.
    itemName: { type: String, trim: true, maxlength: 100 },
    unit: { type: String, trim: true, maxlength: 30 },
    quantity: { type: Number, required: true, min: 1 },
    note: { type: String, trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: ['offered', 'pledged', 'collected', 'delivered', 'received', 'cancelled', 'declined'],
      default: 'pledged',
      index: true,
    },
    acceptedAt: { type: Date, default: null },
    declinedAt: { type: Date, default: null },
    declineReason: { type: String, trim: true, maxlength: 500, default: '' },
    collectedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    receivedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Pledge', pledgeSchema);