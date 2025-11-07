/**
 * Comprehensive functional test suite for the IoT Supply Chain Tracking backend.
 *
 * Run with: npm run test:full
 *
 * This script exercises the full happy-path workflow:
 *  1. Health check
 *  2. Fetch existing factory & customer references (via API or database fallback)
 *  3. Create a new order
 *  4. Retrieve order details
 *  5. Update order status (dispatched -> in_transit via tracking update)
 *  6. Create GPS tracking update and verify history/route/ETA
 *  7. Run the verification flow (start -> scan all items -> complete)
 *  8. Execute defensive negative tests (invalid order, duplicate RFID, etc.)
 *
 * The script exits with code 0 on success, or 1 on the first failure.
 */
import axios from 'axios';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Factory from '../models/Factory.js';
import Customer from '../models/Customer.js';

dotenv.config();

const API_BASE_URL = process.env.API_URL || `http://localhost:${process.env.PORT || 5000}`;
const summary = [];
let mongooseConnected = false;
let authToken;
let authEmail;
let authPassword;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function logSuccess(name, detail) {
  console.log(`✅ ${name}`);
  if (detail) {
    console.log(`   ${detail}`);
  }
  summary.push({ name, status: 'passed' });
}

function logWarning(name, detail) {
  console.log(`⚠️  ${name}`);
  if (detail) {
    console.log(`   ${detail}`);
  }
  summary.push({ name, status: 'warning', detail });
}

async function logFailure(name, error) {
  console.error(`❌ ${name}`);
  if (error.response) {
    console.error(`   Status: ${error.response.status}`);
    console.error(`   Response: ${JSON.stringify(error.response.data, null, 2)}`);
  } else {
    console.error(`   Error: ${error.message}`);
  }
  summary.push({ name, status: 'failed', error: error.message || error.toString() });
  await closeConnections();
  process.exit(1);
}

async function runStep(name, fn) {
  try {
    const result = await fn();
    logSuccess(name);
    return result;
  } catch (error) {
    await logFailure(name, error);
  }
}

async function runExpectFailure(name, fn, expectedStatus) {
  try {
    await fn();
    await logFailure(name, new Error('Request succeeded but failure was expected'));
  } catch (error) {
    const status = error.response?.status;
    if (status === expectedStatus) {
      logSuccess(name, `Expected failure confirmed (status ${status})`);
      return;
    }
    await logFailure(name, error);
  }
}

async function ensureMongoose() {
  if (!mongooseConnected) {
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI missing from environment');
    }
    await mongoose.connect(process.env.MONGODB_URI);
    mongooseConnected = true;
  }
}

async function closeConnections() {
  if (mongooseConnected) {
    await mongoose.connection.close().catch(() => {});
    mongooseConnected = false;
  }
}

function randomString(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

async function fetchFactoryAndCustomerIds() {
  // Try to get IDs via the API first (from existing orders)
  try {
    const response = await axios.get(`${API_BASE_URL}/api/orders`, {
      params: { page: 1, limit: 1 },
    });

    if (response.data?.data?.length) {
      const order = response.data.data[0];
      const factoryId = order.factoryId?._id || order.factoryId;
      const customerId = order.customerId?._id || order.customerId;
      const factoryLocation = order.factoryId?.location || null;
      const customerLocation = order.customerId?.location || null;
      if (factoryId && customerId) {
        logSuccess('Fetched factory/customer IDs via API', `factoryId=${factoryId}, customerId=${customerId}`);
        return { factoryId, customerId, factoryLocation, customerLocation };
      }
    }
  } catch (error) {
    console.warn('API lookup for factory/customer failed; falling back to database lookup.');
  }

  // Fallback to MongoDB (requires direct connection)
  await ensureMongoose();
  const factoryDoc = await Factory.findOne();
  const customerDoc = await Customer.findOne();
  if (!factoryDoc || !customerDoc) {
    throw new Error('No factories/customers found. Run "npm run seed" first.');
  }
  logSuccess('Fetched factory/customer IDs via database', `factoryId=${factoryDoc._id}, customerId=${customerDoc._id}`);
  return {
    factoryId: factoryDoc._id.toString(),
    customerId: customerDoc._id.toString(),
    factoryLocation: factoryDoc.location || null,
    customerLocation: customerDoc.location || null,
  };
}

async function main() {
  console.log('🚀 Starting comprehensive backend verification...');

  await runStep('Health check', async () => {
    let response;
    try {
      response = await axios.get(`${API_BASE_URL}/health`, { timeout: 5000 });
    } catch (error) {
      if (error.code === 'ECONNREFUSED') {
        throw new Error(`Cannot reach backend at ${API_BASE_URL}. Start the server before running this suite.`);
      }
      throw error;
    }
    if (response.status !== 200 || !response.data?.success) {
      throw new Error(`Unexpected health response: ${response.status} ${JSON.stringify(response.data)}`);
    }
  });

  authEmail = `${randomString('user').toLowerCase()}@example.com`;
  authPassword = 'Password123!';

  await runStep('User signup', async () => {
    const res = await axios.post(`${API_BASE_URL}/api/auth/signup`, {
      name: 'Test Automation User',
      email: authEmail,
      password: authPassword,
      role: 'customer',
    });
    if (res.status !== 201 || !res.data?.data?.token) {
      throw new Error('Signup response missing token');
    }
    authToken = res.data.data.token;
  });

  await runStep('User login', async () => {
    const res = await axios.post(`${API_BASE_URL}/api/auth/login`, {
      email: authEmail,
      password: authPassword,
    });
    if (res.status !== 200 || !res.data?.data?.token) {
      throw new Error('Login response missing token');
    }
    authToken = res.data.data.token;
  });

  await runStep('Get authenticated profile', async () => {
    const res = await axios.get(`${API_BASE_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.status !== 200 || res.data?.data?.user?.email !== authEmail.toLowerCase()) {
      throw new Error('Profile lookup failed');
    }
  });

  const { factoryId, customerId, customerLocation } = await fetchFactoryAndCustomerIds();

  const orderPayload = {
    factoryId,
    customerId,
    items: [
      {
        productId: randomString('PROD'),
        productName: 'Industrial Sensor',
        rfidTag: randomString('RFID'),
        quantity: 2,
        category: 'Electronics',
      },
      {
        productId: randomString('PROD'),
        productName: 'Calibration Kit',
        rfidTag: randomString('RFID'),
        quantity: 1,
        category: 'Tools',
      },
    ],
    truckId: randomString('TRK'),
    estimatedDelivery: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
  };

  const createOrderResponse = await runStep('Create new order', async () => {
    const response = await axios.post(`${API_BASE_URL}/api/orders/create`, orderPayload);
    if (!response.data?.success) {
      throw new Error('Order creation failed');
    }
    return response;
  });

  const createdOrder = createOrderResponse.data.data;
  const orderId = createdOrder.orderId;
  const orderItems = createdOrder.items || [];

  if (!orderId || !orderItems.length) {
    await logFailure('Validate created order payload', new Error('Order response missing required data'));
  }

  await runStep('Get order by ID', async () => {
    const response = await axios.get(`${API_BASE_URL}/api/orders/${orderId}`);
    if (response.status !== 200 || response.data?.data?.orderId !== orderId) {
      throw new Error('Order lookup failed');
    }
  });

  await runStep('Update order status to dispatched', async () => {
    const response = await axios.patch(`${API_BASE_URL}/api/orders/${orderId}/status`, {
      status: 'dispatched',
      notes: 'Dispatched from automated test suite',
    });
    if (response.status !== 200 || response.data?.data?.status !== 'dispatched') {
      throw new Error('Order status update failed');
    }
  });

  const trackingPayload = {
    orderId,
    truckId: orderPayload.truckId,
    latitude: 19.0760,
    longitude: 72.8777,
    speed: 48,
    heading: 90,
    accuracy: 10,
    batteryLevel: 82,
    timestamp: new Date().toISOString(),
    status: 'active',
  };

  await runStep('Post tracking update', async () => {
    const response = await axios.post(`${API_BASE_URL}/api/tracking/update`, trackingPayload);
    if (response.status !== 201 || !response.data?.success) {
      throw new Error('Tracking update failed');
    }
  });

  await runStep('Get latest tracking location', async () => {
    const response = await axios.get(`${API_BASE_URL}/api/tracking/${orderId}/latest`);
    if (response.status !== 200 || response.data?.data?.truckId !== orderPayload.truckId) {
      throw new Error('Latest tracking lookup failed');
    }
  });

  await runStep('Get tracking history', async () => {
    const response = await axios.get(`${API_BASE_URL}/api/tracking/${orderId}/history`, {
      params: { limit: 10 },
    });
    if (response.status !== 200 || !Array.isArray(response.data?.data) || !response.data.data.length) {
      throw new Error('Tracking history missing');
    }
  });

  await runStep('Get tracking route', async () => {
    const response = await axios.get(`${API_BASE_URL}/api/tracking/${orderId}/route`);
    if (response.status !== 200 || response.data?.data?.type !== 'LineString') {
      throw new Error('Route lookup failed');
    }
  });

  await runStep('Calculate ETA', async () => {
    const response = await axios.post(`${API_BASE_URL}/api/tracking/${orderId}/eta`);
    if (response.status !== 200 || typeof response.data?.data?.eta !== 'number') {
      throw new Error('ETA calculation failed');
    }
  });

  await runStep('Start verification', async () => {
    const response = await axios.post(`${API_BASE_URL}/api/verification/start`, {
      orderId,
      verifiedBy: 'Automated QA Suite',
    });
    if (response.status !== 201 || response.data?.data?.verificationStatus !== 'in_progress') {
      throw new Error('Verification start failed');
    }
  });

  await sleep(500);

  for (const item of orderItems) {
    await runStep(`Scan RFID tag ${item.rfidTag}`, async () => {
      const response = await axios.post(`${API_BASE_URL}/api/verification/scan`, {
        orderId,
        rfidTag: item.rfidTag,
        latitude: customerLocation?.coordinates?.lat || 17.3850,
        longitude: customerLocation?.coordinates?.lng || 78.4867,
      });
      if (response.status !== 200 || !response.data?.data?.scannedItem?.isExpected) {
        throw new Error(`RFID scan failed for tag ${item.rfidTag}`);
      }
    });
  }

  await runStep('Complete verification', async () => {
    const response = await axios.post(`${API_BASE_URL}/api/verification/complete`, {
      orderId,
      notes: 'Automated test completed all scans',
    });
    if (response.status !== 200 || response.data?.data?.missingItems?.length) {
      throw new Error('Verification completion detected missing items unexpectedly');
    }
  });

  await runStep('Get verification details', async () => {
    const response = await axios.get(`${API_BASE_URL}/api/verification/${orderId}`);
    if (response.status !== 200 || response.data?.data?.verificationStatus !== 'completed') {
      throw new Error('Verification status not completed');
    }
  });

  await runExpectFailure('Fetch non-existent order should 404', async () => {
    await axios.get(`${API_BASE_URL}/api/orders/DOES-NOT-EXIST`);
  }, 404);

  await runExpectFailure('Create order with missing fields should 400', async () => {
    await axios.post(`${API_BASE_URL}/api/orders/create`, {
      factoryId,
      items: [],
    });
  }, 400);

  await runExpectFailure('Duplicate RFID scan should fail', async () => {
    await axios.post(`${API_BASE_URL}/api/verification/scan`, {
      orderId,
      rfidTag: orderItems[0].rfidTag,
    });
  }, 400);

  await closeConnections();

  console.log('\n🎉 Comprehensive API verification completed successfully!');
  console.log('----------------------------------------------------------------');
  summary.forEach((step, index) => {
    console.log(`${index + 1}. [${step.status.toUpperCase()}] ${step.name}${step.detail ? ` - ${step.detail}` : ''}`);
  });
  console.log('----------------------------------------------------------------');
  console.log('✅ All critical endpoints and workflows validated.');
  process.exit(0);
}

main().catch(async (error) => {
  await logFailure('Unhandled error in test suite', error);
});
