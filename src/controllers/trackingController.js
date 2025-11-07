import Tracking from '../models/Tracking.js';
import Order from '../models/Order.js';
import Factory from '../models/Factory.js';
import Customer from '../models/Customer.js';
import { successResponse, errorResponse } from '../utils/responseFormatter.js';
import { emitLocationUpdate } from '../config/socket.js';
import { calculateDistance, calculateAverageSpeed, calculateETA } from '../utils/distanceCalculator.js';

/**
 * Update GPS location
 */
export const updateLocation = async (req, res) => {
  try {
    const {
      orderId,
      truckId,
      latitude,
      longitude,
      speed,
      heading,
      accuracy,
      batteryLevel,
      timestamp,
      status,
    } = req.body;

    // Find order
    const order = await Order.findOne({ orderId });
    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    // Get previous location to calculate distance
    const previousTracking = await Tracking.findOne({ orderId: order._id })
      .sort({ timestamp: -1 });

    let distance = 0;
    if (previousTracking) {
      distance = calculateDistance(
        previousTracking.latitude,
        previousTracking.longitude,
        latitude,
        longitude
      );
    }

    // Create tracking record
    const tracking = new Tracking({
      orderId: order._id,
      truckId,
      location: {
        type: 'Point',
        coordinates: [longitude, latitude],
      },
      latitude,
      longitude,
      speed,
      heading,
      accuracy,
      batteryLevel,
      timestamp: timestamp ? new Date(timestamp) : new Date(),
      status: status || 'active',
    });

    await tracking.save();

    // Update order status to 'in_transit' if currently 'dispatched'
    if (order.status === 'dispatched') {
      order.status = 'in_transit';
      await order.save();
    }

    const trackingData = {
      ...tracking.toObject(),
      distanceFromPrevious: distance,
    };

    // Emit Socket.io event
    emitLocationUpdate(orderId, trackingData);

    return successResponse(res, trackingData, 'Location updated successfully', 201);
  } catch (error) {
    console.error('Update location error:', error);
    return errorResponse(res, error.message, 500);
  }
};

/**
 * Get latest location for an order
 */
export const getLatestLocation = async (req, res) => {
  try {
    const { orderId } = req.params;

    const order = await Order.findOne({ orderId });
    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    const tracking = await Tracking.findOne({ orderId: order._id })
      .sort({ timestamp: -1 });

    if (!tracking) {
      return errorResponse(res, 'No tracking data found for this order', 404);
    }

    return successResponse(res, tracking, 'Latest location retrieved successfully');
  } catch (error) {
    console.error('Get latest location error:', error);
    return errorResponse(res, error.message, 500);
  }
};

/**
 * Get tracking history for an order
 */
export const getTrackingHistory = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { startDate, endDate, limit = 100 } = req.query;

    const order = await Order.findOne({ orderId });
    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    const query = { orderId: order._id };

    if (startDate || endDate) {
      query.timestamp = {};
      if (startDate) query.timestamp.$gte = new Date(startDate);
      if (endDate) query.timestamp.$lte = new Date(endDate);
    }

    const trackingHistory = await Tracking.find(query)
      .sort({ timestamp: -1 })
      .limit(parseInt(limit));

    return successResponse(res, trackingHistory, 'Tracking history retrieved successfully');
  } catch (error) {
    console.error('Get tracking history error:', error);
    return errorResponse(res, error.message, 500);
  }
};

/**
 * Get route as LineString for map display
 */
export const getRoute = async (req, res) => {
  try {
    const { orderId } = req.params;

    const order = await Order.findOne({ orderId });
    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    const trackingPoints = await Tracking.find({ orderId: order._id })
      .sort({ timestamp: 1 });

    if (trackingPoints.length === 0) {
      return errorResponse(res, 'No route data found', 404);
    }

    const coordinates = trackingPoints.map(point => [
      point.longitude,
      point.latitude,
    ]);

    const route = {
      type: 'LineString',
      coordinates,
    };

    return successResponse(res, route, 'Route retrieved successfully');
  } catch (error) {
    console.error('Get route error:', error);
    return errorResponse(res, error.message, 500);
  }
};

/**
 * Get all active orders for a truck
 */
export const getTruckOrders = async (req, res) => {
  try {
    const { truckId } = req.params;

    const orders = await Order.find({
      truckId,
      status: { $in: ['dispatched', 'in_transit'] },
    }).populate('factoryId customerId');

    // Get latest location for each order
    const ordersWithLocation = await Promise.all(
      orders.map(async (order) => {
        const latestLocation = await Tracking.findOne({ orderId: order._id })
          .sort({ timestamp: -1 });

        return {
          ...order.toObject(),
          latestLocation: latestLocation || null,
        };
      })
    );

    return successResponse(res, {
      truck: truckId,
      orders: ordersWithLocation,
    }, 'Truck orders retrieved successfully');
  } catch (error) {
    console.error('Get truck orders error:', error);
    return errorResponse(res, error.message, 500);
  }
};

/**
 * Calculate ETA for an order
 */
export const calculateOrderETA = async (req, res) => {
  try {
    const { orderId } = req.params;

    const order = await Order.findOne({ orderId })
      .populate('customerId');

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    // Get latest location
    const latestTracking = await Tracking.findOne({ orderId: order._id })
      .sort({ timestamp: -1 });

    if (!latestTracking) {
      return errorResponse(res, 'No tracking data available', 404);
    }

    // Get customer destination
    const customer = order.customerId;
    if (!customer || !customer.location || !customer.location.coordinates) {
      return errorResponse(res, 'Customer location not available', 400);
    }

    const destination = customer.location.coordinates;

    // Calculate distance
    const distance = calculateDistance(
      latestTracking.latitude,
      latestTracking.longitude,
      destination.lat,
      destination.lng
    );

    // Get recent tracking points for average speed
    const recentTracking = await Tracking.find({
      orderId: order._id,
      timestamp: { $gte: new Date(Date.now() - 3600000) }, // Last hour
    }).limit(10);

    const averageSpeed = calculateAverageSpeed(recentTracking) || 50; // Default 50 km/h

    // Calculate ETA
    const etaMinutes = calculateETA(distance, averageSpeed);

    return successResponse(res, {
      eta: etaMinutes,
      distance,
      duration: etaMinutes,
      averageSpeed,
      currentLocation: {
        lat: latestTracking.latitude,
        lng: latestTracking.longitude,
      },
      destination: {
        lat: destination.lat,
        lng: destination.lng,
      },
    }, 'ETA calculated successfully');
  } catch (error) {
    console.error('Calculate ETA error:', error);
    return errorResponse(res, error.message, 500);
  }
};

/**
 * Get all active shipments
 */
export const getActiveShipments = async (req, res) => {
  try {
    const orders = await Order.find({
      status: { $in: ['dispatched', 'in_transit'] },
    }).populate('factoryId customerId');

    const activeShipments = await Promise.all(
      orders.map(async (order) => {
        const latestLocation = await Tracking.findOne({ orderId: order._id })
          .sort({ timestamp: -1 });

        return {
          orderId: order.orderId,
          order: order.toObject(),
          latestLocation: latestLocation || null,
        };
      })
    );

    return successResponse(res, activeShipments, 'Active shipments retrieved successfully');
  } catch (error) {
    console.error('Get active shipments error:', error);
    return errorResponse(res, error.message, 500);
  }
};

