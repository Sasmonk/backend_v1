import express from 'express';
import {
  createOrder,
  getOrders,
  getOrderById,
  updateOrderStatus,
  cancelOrder,
  getOrderHistory,
} from '../controllers/orderController.js';
import {
  validateOrderCreate,
  validateOrderUpdate,
} from '../middleware/validation.js';
import { generalLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

// Apply rate limiting to all routes
router.use(generalLimiter);

// Create order
router.post('/create', validateOrderCreate, createOrder);

// Get all orders
router.get('/', getOrders);

// Get order by ID
router.get('/:orderId', getOrderById);

// Update order status
router.patch('/:orderId/status', validateOrderUpdate, updateOrderStatus);

// Cancel order
router.delete('/:orderId', cancelOrder);

// Get order history
router.get('/:orderId/history', getOrderHistory);

export default router;

