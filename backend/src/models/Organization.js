const mongoose = require('mongoose');

const organizationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 150 },
    type: {
      type: String,
      enum: ['barangay', 'relief_group', 'school', 'association', 'other'],
      default: 'other',
    },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    contactNumber: { type: String, trim: true, maxlength: 30 },
    description: { type: String, trim: true, maxlength: 1000 },
    representative: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['pending', 'verified', 'rejected', 'suspended'], default: 'pending', index: true },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedAt: { type: Date, default: null },
    rejectionReason: { type: String, trim: true, maxlength: 500, default: '' },
    suspensionReason: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Organization', organizationSchema);