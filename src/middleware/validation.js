import Joi from 'joi';

/**
 * Validation middleware factory
 */
export const validate = (schema) => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const errors = error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message,
      }));

      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors,
      });
    }

    req.body = value;
    next();
  };
};

/**
 * Validation schemas
 */

// Order creation schema
export const validateOrderCreate = validate(
  Joi.object({
    factoryId: Joi.string().required(),
    customerId: Joi.string().required(),
    items: Joi.array()
      .items(
        Joi.object({
          productId: Joi.string().required(),
          productName: Joi.string().required(),
          rfidTag: Joi.string().required(),
          quantity: Joi.number().integer().min(1).default(1),
          category: Joi.string().optional(),
        })
      )
      .min(1)
      .required(),
    truckId: Joi.string().optional(),
    estimatedDelivery: Joi.date().optional(),
  })
);

// Order status update schema
export const validateOrderUpdate = validate(
  Joi.object({
    status: Joi.string()
      .valid('created', 'dispatched', 'in_transit', 'delivered', 'verified', 'completed', 'disputed', 'cancelled')
      .required(),
    notes: Joi.string().optional(),
  })
);

// Tracking update schema
export const validateTrackingUpdate = validate(
  Joi.object({
    orderId: Joi.string().required(),
    truckId: Joi.string().required(),
    latitude: Joi.number().min(-90).max(90).required(),
    longitude: Joi.number().min(-180).max(180).required(),
    speed: Joi.number().min(0).optional(),
    heading: Joi.number().min(0).max(360).optional(),
    accuracy: Joi.number().min(0).optional(),
    batteryLevel: Joi.number().min(0).max(100).optional(),
    timestamp: Joi.date().optional().default(() => new Date()),
    status: Joi.string().valid('active', 'idle', 'stopped').optional(),
  })
);

// Verification start schema
export const validateVerificationStart = validate(
  Joi.object({
    orderId: Joi.string().required(),
    verifiedBy: Joi.string().required(),
  })
);

// Verification scan schema
export const validateVerificationScan = validate(
  Joi.object({
    orderId: Joi.string().required(),
    rfidTag: Joi.string().required(),
    latitude: Joi.number().min(-90).max(90).optional(),
    longitude: Joi.number().min(-180).max(180).optional(),
  })
);

// Verification complete schema
export const validateVerificationComplete = validate(
  Joi.object({
    orderId: Joi.string().required(),
    notes: Joi.string().optional(),
  })
);

// Auth signup schema
export const validateAuthSignup = validate(
  Joi.object({
    name: Joi.string().min(2).max(120).required(),
    email: Joi.string().email().required(),
    password: Joi.string().min(6).max(128).required(),
    role: Joi.string().valid('factory', 'customer', 'admin').optional(),
  })
);

// Auth login schema
export const validateAuthLogin = validate(
  Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().min(6).max(128).required(),
  })
);

