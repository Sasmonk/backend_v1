import express from 'express';
import {
  startVerification,
  scanItem,
  completeVerification,
  getVerification,
  reportMissingItems,
  getFactoryDisputes,
  resolveDispute,
} from '../controllers/verificationController.js';
import {
  validateVerificationStart,
  validateVerificationScan,
  validateVerificationComplete,
} from '../middleware/validation.js';
import { verificationLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

// Apply rate limiting
router.use(verificationLimiter);

// Start verification
router.post('/start', validateVerificationStart, startVerification);

// Scan RFID tag
router.post('/scan', validateVerificationScan, scanItem);

// Complete verification
router.post('/complete', validateVerificationComplete, completeVerification);

// Get verification details
router.get('/:orderId', getVerification);

// Report missing items
router.post('/:orderId/report-missing', reportMissingItems);

// Get factory disputes
router.get('/factory/:factoryId/disputes', getFactoryDisputes);

// Resolve dispute
router.patch('/:verificationId/resolve', resolveDispute);

export default router;

