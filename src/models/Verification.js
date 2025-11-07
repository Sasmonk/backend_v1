import mongoose from 'mongoose';

const verificationSchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      unique: true,
    },
    scannedItems: [
      {
        rfidTag: {
          type: String,
          required: true,
        },
        productId: String,
        productName: String,
        scannedAt: {
          type: Date,
          default: Date.now,
        },
        scanLocation: {
          latitude: Number,
          longitude: Number,
        },
      },
    ],
    expectedItems: [
      {
        productId: String,
        productName: String,
        rfidTag: String,
        quantity: Number,
        category: String,
      },
    ],
    missingItems: [
      {
        productId: String,
        productName: String,
        rfidTag: String,
        quantity: Number,
      },
    ],
    extraItems: [
      {
        rfidTag: String,
        productId: String,
        productName: String,
        scannedAt: Date,
      },
    ],
    verificationStatus: {
      type: String,
      enum: ['pending', 'in_progress', 'completed', 'disputed'],
      default: 'pending',
    },
    verifiedBy: String,
    startedAt: Date,
    completedAt: Date,
    notes: String,
  },
  {
    timestamps: true,
  }
);

// Indexes
verificationSchema.index({ orderId: 1 }, { unique: true });
verificationSchema.index({ verificationStatus: 1 });

// Virtual for progress percentage
verificationSchema.virtual('progress').get(function () {
  if (!this.expectedItems || this.expectedItems.length === 0) {
    return 0;
  }
  const scannedCount = this.scannedItems ? this.scannedItems.length : 0;
  return Math.round((scannedCount / this.expectedItems.length) * 100);
});

verificationSchema.set('toJSON', { virtuals: true });

const Verification = mongoose.model('Verification', verificationSchema);

export default Verification;

