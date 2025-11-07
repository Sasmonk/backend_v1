import mongoose from 'mongoose';

const factorySchema = new mongoose.Schema(
  {
    factoryId: {
      type: String,
      required: true,
      unique: true,
    },
    name: {
      type: String,
      required: true,
    },
    location: {
      address: String,
      city: String,
      state: String,
      pincode: String,
      coordinates: {
        lat: Number,
        lng: Number,
      },
    },
    contactPerson: String,
    email: String,
    phone: String,
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
factorySchema.index({ factoryId: 1 });

const Factory = mongoose.model('Factory', factorySchema);

export default Factory;

