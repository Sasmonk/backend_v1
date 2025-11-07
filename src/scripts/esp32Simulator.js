/**
 * ESP32 Simulator - Mock GPS and RFID device for testing
 * 
 * This simulator mimics the behavior of an ESP32 device that:
 * 1. Sends GPS location updates periodically
 * 2. Simulates RFID tag scanning
 * 
 * Usage: npm run simulator
 */

import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const API_BASE_URL = process.env.API_URL || 'http://localhost:5000';

// Simulated truck data
const trucks = [
  {
    truckId: 'TRK-001',
    orderId: null, // Will be set when order is created
    currentLat: 19.0760, // Mumbai
    currentLng: 72.8777,
    destinationLat: 17.3850, // Hyderabad
    destinationLng: 78.4867,
    speed: 50, // km/h
    heading: 90,
    batteryLevel: 85,
    isMoving: true,
  },
];

// Simulated RFID tags for an order
let orderRfidTags = [];

/**
 * Generate realistic GPS coordinates along a route
 */
function generateNextLocation(truck) {
  if (!truck.isMoving) {
    return { lat: truck.currentLat, lng: truck.currentLng };
  }

  // Calculate distance to destination
  const distance = calculateDistance(
    truck.currentLat,
    truck.currentLng,
    truck.destinationLat,
    truck.destinationLng
  );

  // If close to destination, stop
  if (distance < 1) {
    truck.isMoving = false;
    return { lat: truck.destinationLat, lng: truck.destinationLng };
  }

  // Move towards destination
  const bearing = calculateBearing(
    truck.currentLat,
    truck.currentLng,
    truck.destinationLat,
    truck.destinationLng
  );

  // Move approximately 1 km per update (assuming 5 second intervals at 50 km/h)
  const distancePerUpdate = (truck.speed / 3600) * 5; // km
  const newLat = truck.currentLat + (distancePerUpdate / 111) * Math.cos(bearing * Math.PI / 180);
  const newLng = truck.currentLng + (distancePerUpdate / 111) * Math.sin(bearing * Math.PI / 180);

  truck.currentLat = newLat;
  truck.currentLng = newLng;
  truck.heading = bearing;

  // Simulate battery drain
  truck.batteryLevel = Math.max(70, truck.batteryLevel - 0.01);

  return { lat: newLat, lng: newLng };
}

/**
 * Calculate distance between two coordinates (Haversine formula)
 */
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) *
    Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Calculate bearing between two coordinates
 */
function calculateBearing(lat1, lon1, lat2, lon2) {
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const lat1Rad = lat1 * Math.PI / 180;
  const lat2Rad = lat2 * Math.PI / 180;
  const y = Math.sin(dLon) * Math.cos(lat2Rad);
  const x =
    Math.cos(lat1Rad) * Math.sin(lat2Rad) -
    Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLon);
  const bearing = Math.atan2(y, x) * 180 / Math.PI;
  return (bearing + 360) % 360;
}

/**
 * Send GPS location update to API
 */
async function sendLocationUpdate(truck) {
  if (!truck.orderId) {
    console.log(`⚠️  Truck ${truck.truckId} has no active order`);
    return;
  }

  const location = generateNextLocation(truck);

  try {
    const response = await axios.post(`${API_BASE_URL}/api/tracking/update`, {
      orderId: truck.orderId,
      truckId: truck.truckId,
      latitude: location.lat,
      longitude: location.lng,
      speed: truck.speed,
      heading: truck.heading,
      accuracy: 10,
      batteryLevel: Math.round(truck.batteryLevel),
      timestamp: new Date().toISOString(),
      status: truck.isMoving ? 'active' : 'stopped',
    });

    console.log(`📍 [${truck.truckId}] Location updated: ${location.lat.toFixed(4)}, ${location.lng.toFixed(4)} | Speed: ${truck.speed} km/h | Battery: ${Math.round(truck.batteryLevel)}%`);
  } catch (error) {
    console.error(`❌ [${truck.truckId}] Failed to update location:`, error.response?.data?.message || error.message);
  }
}

/**
 * Simulate RFID tag scanning
 */
async function simulateRfidScan(orderId) {
  if (orderRfidTags.length === 0) {
    console.log('⚠️  No RFID tags available for scanning');
    return;
  }

  // Pick a random RFID tag
  const randomIndex = Math.floor(Math.random() * orderRfidTags.length);
  const rfidTag = orderRfidTags[randomIndex];

  try {
    const response = await axios.post(`${API_BASE_URL}/api/verification/scan`, {
      orderId,
      rfidTag,
      latitude: 17.3850, // Customer location
      longitude: 78.4867,
    });

    console.log(`📱 RFID scanned: ${rfidTag} | Progress: ${response.data.data.progress.scanned}/${response.data.data.progress.total}`);
  } catch (error) {
    console.error(`❌ Failed to scan RFID:`, error.response?.data?.message || error.message);
  }
}

/**
 * Get active orders for a truck
 */
async function getActiveOrders(truckId) {
  try {
    const response = await axios.get(`${API_BASE_URL}/api/tracking/truck/${truckId}`);
    if (response.data.data.orders && response.data.data.orders.length > 0) {
      return response.data.data.orders[0];
    }
    return null;
  } catch (error) {
    console.error(`❌ Failed to get active orders:`, error.message);
    return null;
  }
}

/**
 * Get order details and extract RFID tags
 */
async function loadOrderRfidTags(orderId) {
  try {
    const response = await axios.get(`${API_BASE_URL}/api/orders/${orderId}`);
    if (response.data.data && response.data.data.items) {
      orderRfidTags = response.data.data.items.map(item => item.rfidTag);
      console.log(`📦 Loaded ${orderRfidTags.length} RFID tags for order ${orderId}`);
    }
  } catch (error) {
    console.error(`❌ Failed to load order:`, error.message);
  }
}

/**
 * Main simulator loop
 */
async function startSimulator() {
  console.log('🚀 ESP32 Simulator Started');
  console.log(`📡 API URL: ${API_BASE_URL}\n`);

  // Check if server is running
  try {
    await axios.get(`${API_BASE_URL}/health`);
    console.log('✅ Backend server is running\n');
  } catch (error) {
    console.error('❌ Backend server is not running. Please start the server first.');
    console.log('   Run: npm run dev\n');
    process.exit(1);
  }

  // Initialize trucks with orders
  for (const truck of trucks) {
    const activeOrder = await getActiveOrders(truck.truckId);
    if (activeOrder) {
      truck.orderId = activeOrder.orderId;
      await loadOrderRfidTags(activeOrder.orderId);
      console.log(`🚛 Truck ${truck.truckId} assigned to order ${truck.orderId}\n`);
    } else {
      console.log(`⚠️  Truck ${truck.truckId} has no active orders`);
      console.log(`   Create an order first or manually set orderId in the simulator\n`);
    }
  }

  // GPS update interval (every 5 seconds)
  setInterval(() => {
    trucks.forEach(truck => {
      if (truck.orderId) {
        sendLocationUpdate(truck);
      }
    });
  }, 5000);

  // Try to find orders periodically (every 30 seconds)
  setInterval(async () => {
    for (const truck of trucks) {
      if (!truck.orderId) {
        const activeOrder = await getActiveOrders(truck.truckId);
        if (activeOrder) {
          truck.orderId = activeOrder.orderId;
          await loadOrderRfidTags(activeOrder.orderId);
          console.log(`✅ Truck ${truck.truckId} now assigned to order ${truck.orderId}`);
        }
      }
    }
  }, 30000);

  // RFID scan interval (every 10 seconds, only if order is delivered)
  setInterval(async () => {
    for (const truck of trucks) {
      if (truck.orderId && !truck.isMoving && orderRfidTags.length > 0) {
        await simulateRfidScan(truck.orderId);
        // Small delay between scans
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
  }, 10000);

  console.log('📡 Simulator is running...');
  console.log('   - GPS updates: Every 5 seconds');
  console.log('   - RFID scans: Every 10 seconds (when truck stopped)\n');
  console.log('Press Ctrl+C to stop\n');
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n\n🛑 Stopping simulator...');
  process.exit(0);
});

// Start simulator
startSimulator().catch(error => {
  console.error('❌ Simulator error:', error);
  process.exit(1);
});

