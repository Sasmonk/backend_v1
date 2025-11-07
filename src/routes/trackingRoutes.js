import express from 'express';
import {
  updateLocation,
  getLatestLocation,
  getTrackingHistory,
  getRoute,
  getTruckOrders,
  calculateOrderETA,
  getActiveShipments,
} from '../controllers/trackingController.js';
import { validateTrackingUpdate } from '../middleware/validation.js';
import { trackingLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

// Apply rate limiting
router.use(trackingLimiter);

// Update GPS location
router.post('/update', validateTrackingUpdate, updateLocation);

// Get latest location
router.get('/:orderId/latest', getLatestLocation);

// Get tracking history
router.get('/:orderId/history', getTrackingHistory);

// Get route
router.get('/:orderId/route', getRoute);

// Get truck orders
router.get('/truck/:truckId', getTruckOrders);

// Calculate ETA
router.post('/:orderId/eta', calculateOrderETA);

// Get active shipments
router.get('/active', getActiveShipments);

export default router;

