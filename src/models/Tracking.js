import mongoose from 'mongoose';

const trackingSchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      index: true,
    },
    truckId: {
      type: String,
      required: true,
      index: true,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true,
      },
    },
    latitude: {
      type: Number,
      required: true,
    },
    longitude: {
      type: Number,
      required: true,
    },
    speed: {
      type: Number,
      min: 0,
    },
    heading: {
      type: Number,
      min: 0,
      max: 360,
    },
    accuracy: {
      type: Number,
      min: 0,
    },
    timestamp: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    batteryLevel: {
      type: Number,
      min: 0,
      max: 100,
    },
    status: {
      type: String,
      enum: ['active', 'idle', 'stopped'],
      default: 'active',
    },
  },
  {
    timestamps: true,
  }
);

// 2dsphere index for geospatial queries
trackingSchema.index({ location: '2dsphere' });
trackingSchema.index({ orderId: 1, timestamp: -1 });
trackingSchema.index({ truckId: 1, timestamp: -1 });

const Tracking = mongoose.model('Tracking', trackingSchema);

export default Tracking;

