const mongoose = require('mongoose');

const needSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    category: {
      type: String,
      enum: ['food', 'clothing', 'school_supplies', 'other'],
      required: true,
      index: true,
    },
    itemName: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 1000 },
    unit: { type: String, required: true, trim: true, maxlength: 30 },
    quantityRequested: { type: Number, required: true, min: 1 },
    quantityPledged: { type: Number, default: 0, min: 0 },
    quantityReceived: { type: Number, default: 0, min: 0 },
    dropOffAddress: { type: String, trim: true, maxlength: 300 },
    deadline: { type: Date, required: true, index: true },
    status: {
      type: String,
      enum: ['open', 'partially_pledged', 'fully_pledged', 'fulfilled', 'expired', 'closed'],
      default: 'open',
      index: true,
    },
  },
  { timestamps: true, toJSON: { virtuals: true } }
);

// How much is still lacking (calculated, not stored)
needSchema.virtual('shortage').get(function () {
  return Math.max(0, this.quantityRequested - this.quantityPledged);
});

module.exports = mongoose.model('Need', needSchema);