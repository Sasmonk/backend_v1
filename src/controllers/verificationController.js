import Verification from '../models/Verification.js';
import Order from '../models/Order.js';
import Factory from '../models/Factory.js';
import Customer from '../models/Customer.js';
import { successResponse, errorResponse } from '../utils/responseFormatter.js';
import {
  emitVerificationStarted,
  emitItemScanned,
  emitVerificationCompleted,
  emitMissingItemsReport,
} from '../config/socket.js';

/**
 * Start verification process
 */
export const startVerification = async (req, res) => {
  try {
    const { orderId, verifiedBy } = req.body;

    const order = await Order.findOne({ orderId });
    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    // Check if verification already exists
    let verification = await Verification.findOne({ orderId: order._id });

    if (verification && verification.verificationStatus !== 'pending') {
      return errorResponse(res, 'Verification already started or completed', 400);
    }

    if (!verification) {
      // Create new verification
      verification = new Verification({
        orderId: order._id,
        expectedItems: order.items.map(item => ({
          productId: item.productId,
          productName: item.productName,
          rfidTag: item.rfidTag,
          quantity: item.quantity,
          category: item.category,
        })),
        verificationStatus: 'in_progress',
        verifiedBy,
        startedAt: new Date(),
      });
    } else {
      verification.verificationStatus = 'in_progress';
      verification.verifiedBy = verifiedBy;
      verification.startedAt = new Date();
    }

    await verification.save();

    // Update order status to 'delivered'
    order.status = 'delivered';
    order.deliveredAt = new Date();
    await order.save();

    // Emit Socket.io event
    emitVerificationStarted(orderId, verification.toObject());

    return successResponse(res, verification, 'Verification started successfully', 201);
  } catch (error) {
    console.error('Start verification error:', error);
    return errorResponse(res, error.message, 500);
  }
};

/**
 * Scan RFID tag
 */
export const scanItem = async (req, res) => {
  try {
    const { orderId, rfidTag, latitude, longitude } = req.body;

    const order = await Order.findOne({ orderId });
    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    const verification = await Verification.findOne({ orderId: order._id });

    if (!verification) {
      return errorResponse(res, 'Verification not started. Please start verification first.', 400);
    }

    if (verification.verificationStatus !== 'in_progress') {
      return errorResponse(res, 'Verification is not in progress', 400);
    }

    // Check if already scanned
    const alreadyScanned = verification.scannedItems.some(
      item => item.rfidTag === rfidTag
    );

    if (alreadyScanned) {
      return errorResponse(res, 'Item already scanned', 400);
    }

    // Find expected item
    const expectedItem = verification.expectedItems.find(
      item => item.rfidTag === rfidTag
    );

    if (!expectedItem) {
      // Extra item (not in order)
      verification.extraItems.push({
        rfidTag,
        scannedAt: new Date(),
      });
    } else {
      // Valid item
      verification.scannedItems.push({
        rfidTag,
        productId: expectedItem.productId,
        productName: expectedItem.productName,
        scannedAt: new Date(),
        scanLocation: latitude && longitude ? { latitude, longitude } : undefined,
      });
    }

    await verification.save();

    // Calculate progress
    const progress = {
      scanned: verification.scannedItems.length,
      total: verification.expectedItems.length,
      percentage: Math.round((verification.scannedItems.length / verification.expectedItems.length) * 100),
    };

    const scannedItem = {
      rfidTag,
      productId: expectedItem?.productId,
      productName: expectedItem?.productName,
      isExpected: !!expectedItem,
    };

    // Emit Socket.io event
    emitItemScanned(orderId, scannedItem, progress);

    return successResponse(res, {
      scannedItem,
      progress,
    }, 'Item scanned successfully');
  } catch (error) {
    console.error('Scan item error:', error);
    return errorResponse(res, error.message, 500);
  }
};

/**
 * Complete verification
 */
export const completeVerification = async (req, res) => {
  try {
    const { orderId, notes } = req.body;

    const order = await Order.findOne({ orderId }).populate('factoryId');
    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    const verification = await Verification.findOne({ orderId: order._id });

    if (!verification) {
      return errorResponse(res, 'Verification not found', 404);
    }

    if (verification.verificationStatus === 'completed') {
      return errorResponse(res, 'Verification already completed', 400);
    }

    // Calculate missing items
    const scannedRfidTags = new Set(verification.scannedItems.map(item => item.rfidTag));
    const missingItems = verification.expectedItems.filter(
      item => !scannedRfidTags.has(item.rfidTag)
    );

    verification.missingItems = missingItems;
    verification.verificationStatus = 'completed';
    verification.completedAt = new Date();
    if (notes) verification.notes = notes;

    await verification.save();

    // Update order status
    if (missingItems.length === 0) {
      order.status = 'completed';
    } else {
      order.status = 'disputed';
    }
    order.verifiedAt = new Date();
    await order.save();

    const result = {
      verification: verification.toObject(),
      missingItems,
      extraItems: verification.extraItems,
      factoryId: order.factoryId._id || order.factoryId,
    };

    // Emit Socket.io event
    emitVerificationCompleted(orderId, result);

    // If missing items, notify factory
    if (missingItems.length > 0) {
      emitMissingItemsReport(order.factoryId._id || order.factoryId, orderId, missingItems);
    }

    return successResponse(res, result, 'Verification completed successfully');
  } catch (error) {
    console.error('Complete verification error:', error);
    return errorResponse(res, error.message, 500);
  }
};

/**
 * Get verification details
 */
export const getVerification = async (req, res) => {
  try {
    const { orderId } = req.params;

    const order = await Order.findOne({ orderId });
    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    const verification = await Verification.findOne({ orderId: order._id });

    if (!verification) {
      return errorResponse(res, 'Verification not found', 404);
    }

    const progress = {
      scanned: verification.scannedItems.length,
      total: verification.expectedItems.length,
      percentage: Math.round((verification.scannedItems.length / verification.expectedItems.length) * 100),
    };

    const verificationData = {
      ...verification.toObject(),
      progress,
    };

    return successResponse(res, verificationData, 'Verification retrieved successfully');
  } catch (error) {
    console.error('Get verification error:', error);
    return errorResponse(res, error.message, 500);
  }
};

/**
 * Report missing items
 */
export const reportMissingItems = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { missingItems, notes, reportedBy } = req.body;

    const order = await Order.findOne({ orderId }).populate('factoryId');
    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    const verification = await Verification.findOne({ orderId: order._id });

    if (!verification) {
      return errorResponse(res, 'Verification not found', 404);
    }

    verification.missingItems = missingItems;
    if (notes) verification.notes = notes;
    verification.verificationStatus = 'disputed';
    await verification.save();

    // Emit Socket.io event to factory
    emitMissingItemsReport(order.factoryId._id || order.factoryId, orderId, missingItems);

    return successResponse(res, null, 'Missing items reported to factory');
  } catch (error) {
    console.error('Report missing items error:', error);
    return errorResponse(res, error.message, 500);
  }
};

/**
 * Get disputes for a factory
 */
export const getFactoryDisputes = async (req, res) => {
  try {
    const { factoryId } = req.params;

    const orders = await Order.find({ factoryId })
      .populate('customerId');

    const orderIds = orders.map(order => order._id);

    const verifications = await Verification.find({
      orderId: { $in: orderIds },
      verificationStatus: 'disputed',
    }).populate('orderId');

    const disputes = verifications.map(verification => ({
      verification: verification.toObject(),
      order: verification.orderId,
      customer: orders.find(o => o._id.toString() === verification.orderId._id.toString())?.customerId,
    }));

    return successResponse(res, disputes, 'Disputes retrieved successfully');
  } catch (error) {
    console.error('Get factory disputes error:', error);
    return errorResponse(res, error.message, 500);
  }
};

/**
 * Resolve dispute
 */
export const resolveDispute = async (req, res) => {
  try {
    const { verificationId } = req.params;
    const { resolution, notes } = req.body;

    const verification = await Verification.findById(verificationId);

    if (!verification) {
      return errorResponse(res, 'Verification not found', 404);
    }

    if (verification.verificationStatus !== 'disputed') {
      return errorResponse(res, 'Verification is not in disputed status', 400);
    }

    verification.verificationStatus = 'completed';
    if (notes) verification.notes = notes;
    await verification.save();

    // Update order status
    const order = await Order.findById(verification.orderId);
    if (order) {
      order.status = 'completed';
      await order.save();
    }

    return successResponse(res, verification, 'Dispute resolved successfully');
  } catch (error) {
    console.error('Resolve dispute error:', error);
    return errorResponse(res, error.message, 500);
  }
};

