import rateLimit from 'express-rate-limit';

/**
 * General API rate limiter: 100 requests per 15 minutes
 */
export const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Tracking endpoint rate limiter: 1000 requests per 15 minutes
 * (Higher limit for GPS updates which can be frequent)
 */
export const trackingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000,
  message: {
    success: false,
    message: 'Too many tracking requests from this IP, please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Verification endpoint rate limiter: 500 requests per 15 minutes
 */
export const verificationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500,
  message: {
    success: false,
    message: 'Too many verification requests from this IP, please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

