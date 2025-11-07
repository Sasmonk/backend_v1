import Order from '../models/Order.js';
import Tracking from '../models/Tracking.js';
import Verification from '../models/Verification.js';
import Factory from '../models/Factory.js';
import Customer from '../models/Customer.js';
import { generateOrderId } from '../utils/idGenerator.js';
import { successResponse, errorResponse, paginatedResponse } from '../utils/responseFormatter.js';
import {
  emitOrderCreated,
  emitOrderStatusUpdate,
} from '../config/socket.js';

/**
 * Create a new order
 */
export const createOrder = async (req, res) => {
  try {
    const { factoryId, customerId, items, truckId, estimatedDelivery } = req.body;

    // Validate unique RFID tags
    const rfidTags = items.map(item => item.rfidTag);
    const uniqueTags = new Set(rfidTags);
    if (uniqueTags.size !== rfidTags.length) {
      return errorResponse(res, 'Duplicate RFID tags found in items', 400);
    }

    // Generate order ID
    const orderId = await generateOrderId(Order);

    // Create order
    const order = new Order({
      orderId,
      factoryId,
      customerId,
      items,
      truckId,
      estimatedDelivery: estimatedDelivery ? new Date(estimatedDelivery) : undefined,
      status: 'created',
    });

    await order.save();
    await order.populate('factoryId customerId');

    // Emit Socket.io event
    emitOrderCreated(orderId, order.toObject());

    return successResponse(res, order, 'Order created successfully', 201);
  } catch (error) {
    console.error('Create order error:', error);
    return errorResponse(res, error.message, 500);
  }
};

/**
 * Get all orders with filtering and pagination
 */
export const getOrders = async (req, res) => {
  try {
    const {
      status,
      factoryId,
      customerId,
      startDate,
      endDate,
      page = 1,
      limit = 20,
    } = req.query;

    const query = {};

    if (status) query.status = status;
    if (factoryId) query.factoryId = factoryId;
    if (customerId) query.customerId = customerId;

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const orders = await Order.find(query)
      .populate('factoryId customerId')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Order.countDocuments(query);

    return paginatedResponse(res, orders, page, limit, total, 'Orders retrieved successfully');
  } catch (error) {
    console.error('Get orders error:', error);
    return errorResponse(res, error.message, 500);
  }
};

/**
 * Get single order by ID
 */
export const getOrderById = async (req, res) => {
  try {
    const { orderId } = req.params;

    const order = await Order.findOne({ orderId })
      .populate('factoryId customerId');

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    // Get latest tracking location
    const latestTracking = await Tracking.findOne({ orderId: order._id })
      .sort({ timestamp: -1 });

    // Get verification status
    const verification = await Verification.findOne({ orderId: order._id });

    const orderData = {
      ...order.toObject(),
      latestLocation: latestTracking || null,
      verification: verification || null,
    };

    return successResponse(res, orderData, 'Order retrieved successfully');
  } catch (error) {
    console.error('Get order error:', error);
    return errorResponse(res, error.message, 500);
  }
};

/**
 * Update order status
 */
export const updateOrderStatus = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { status, notes } = req.body;

    const order = await Order.findOne({ orderId });

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    // Update status and timestamps
    order.status = status;

    if (status === 'dispatched' && !order.dispatchedAt) {
      order.dispatchedAt = new Date();
    } else if (status === 'delivered' && !order.deliveredAt) {
      order.deliveredAt = new Date();
    } else if (status === 'verified' && !order.verifiedAt) {
      order.verifiedAt = new Date();
    }

    await order.save();
    await order.populate('factoryId customerId');

    // Emit Socket.io event
    emitOrderStatusUpdate(orderId, status, order.toObject());

    return successResponse(res, order, 'Order status updated successfully');
  } catch (error) {
    console.error('Update order status error:', error);
    return errorResponse(res, error.message, 500);
  }
};

/**
 * Cancel/Delete order (soft delete)
 */
export const cancelOrder = async (req, res) => {
  try {
    const { orderId } = req.params;

    const order = await Order.findOne({ orderId });

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    if (order.status !== 'created') {
      return errorResponse(res, 'Only orders with status "created" can be cancelled', 400);
    }

    order.status = 'cancelled';
    await order.save();

    emitOrderStatusUpdate(orderId, 'cancelled', order.toObject());

    return successResponse(res, null, 'Order cancelled successfully');
  } catch (error) {
    console.error('Cancel order error:', error);
    return errorResponse(res, error.message, 500);
  }
};

/**
 * Get order history
 */
export const getOrderHistory = async (req, res) => {
  try {
    const { orderId } = req.params;

    const order = await Order.findOne({ orderId })
      .populate('factoryId customerId');

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    // Get tracking history
    const trackingHistory = await Tracking.find({ orderId: order._id })
      .sort({ timestamp: -1 });

    // Get verification history
    const verification = await Verification.findOne({ orderId: order._id });

    const history = {
      order,
      tracking: trackingHistory,
      verification: verification || null,
    };

    return successResponse(res, history, 'Order history retrieved successfully');
  } catch (error) {
    console.error('Get order history error:', error);
    return errorResponse(res, error.message, 500);
  }
};

