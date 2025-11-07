import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema(
  {
    orderId: {
      type: String,
      required: true,
      unique: true,
    },
    factoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Factory',
      required: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
    },
    items: [
      {
        productId: {
          type: String,
          required: true,
        },
        productName: {
          type: String,
          required: true,
        },
        rfidTag: {
          type: String,
          required: true,
        },
        quantity: {
          type: Number,
          default: 1,
          min: 1,
        },
        category: String,
      },
    ],
    status: {
      type: String,
      enum: ['created', 'dispatched', 'in_transit', 'delivered', 'verified', 'completed', 'disputed', 'cancelled'],
      default: 'created',
    },
    truckId: String,
    dispatchedAt: Date,
    estimatedDelivery: Date,
    deliveredAt: Date,
    verifiedAt: Date,
    totalItems: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Pre-save hook to calculate totalItems
orderSchema.pre('save', function (next) {
  if (this.items && this.items.length > 0) {
    this.totalItems = this.items.reduce((sum, item) => sum + (item.quantity || 1), 0);
  }
  next();
});

// Indexes
orderSchema.index({ orderId: 1 }, { unique: true });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ factoryId: 1, status: 1 });
orderSchema.index({ customerId: 1, status: 1 });

const Order = mongoose.model('Order', orderSchema);

export default Order;

