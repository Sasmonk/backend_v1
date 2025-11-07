/**
 * API Testing Script
 * Tests all endpoints of the IoT Supply Chain Tracking System
 * 
 * Usage: node src/scripts/testAPI.js
 */

import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const API_BASE_URL = process.env.API_URL || 'http://localhost:5000';

// Test results
const testResults = {
  passed: 0,
  failed: 0,
  errors: [],
};

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logTest(name, passed, error = null) {
  if (passed) {
    testResults.passed++;
    log(`✅ ${name}`, 'green');
  } else {
    testResults.failed++;
    testResults.errors.push({ name, error });
    log(`❌ ${name}`, 'red');
    if (error) {
      log(`   Error: ${error}`, 'yellow');
    }
  }
}

// Test helper function
async function testEndpoint(name, method, url, data = null, expectedStatus = 200) {
  try {
    const config = {
      method,
      url: `${API_BASE_URL}${url}`,
      headers: { 'Content-Type': 'application/json' },
    };

    if (data) {
      config.data = data;
    }

    const response = await axios(config);
    const passed = response.status === expectedStatus;
    logTest(name, passed, passed ? null : `Expected ${expectedStatus}, got ${response.status}`);
    return { passed, data: response.data };
  } catch (error) {
    // If we expect an error status code, check if the actual status matches
    const actualStatus = error.response?.status;
    if (actualStatus && actualStatus === expectedStatus) {
      // This is the expected error - test passed!
      logTest(name, true, null);
      return { passed: true, data: error.response?.data };
    }
    const status = actualStatus || 'N/A';
    const message = error.response?.data?.message || error.message;
    logTest(name, false, `Status: ${status}, Message: ${message} (Expected: ${expectedStatus})`);
    return { passed: false, error };
  }
}

// Main test function
async function runTests() {
  log('\n🧪 Starting API Tests...\n', 'cyan');
  log('='.repeat(60), 'blue');

  // Test 1: Health Check
  log('\n📋 Testing Health Endpoint', 'blue');
  await testEndpoint('Health Check', 'GET', '/health');

  // Test 2: Get All Orders (should work even if empty)
  log('\n📋 Testing Order Endpoints', 'blue');
  const ordersResult = await testEndpoint('Get All Orders', 'GET', '/api/orders');
  
  let factoryId, customerId, orderId;

  // If we have orders, use them; otherwise we'll need to create test data
  if (ordersResult.passed && ordersResult.data?.data?.length > 0) {
    const firstOrder = ordersResult.data.data[0];
    orderId = firstOrder.orderId;
    factoryId = firstOrder.factoryId?._id || firstOrder.factoryId;
    customerId = firstOrder.customerId?._id || firstOrder.customerId;
    log(`   Using existing order: ${orderId}`, 'yellow');
  }

  // Test 3: Get Order by ID (if we have one)
  if (orderId) {
    await testEndpoint('Get Order by ID', 'GET', `/api/orders/${orderId}`);
  } else {
    log('⚠️  Skipping order tests - no orders found. Run seed script first.', 'yellow');
  }

  // Test 4: Get Tracking Data
  log('\n📋 Testing Tracking Endpoints', 'blue');
  const trackingResult = await testEndpoint('Get Active Shipments', 'GET', '/api/tracking/active');
  
  if (orderId) {
    // These may return 404 if order has no tracking data - that's valid
    const latestResult = await testEndpoint('Get Latest Location', 'GET', `/api/tracking/${orderId}/latest`);
    if (!latestResult.passed && latestResult.error?.response?.status === 404) {
      // 404 is valid if order has no tracking - mark as passed
      testResults.passed++;
      testResults.failed--;
      testResults.errors = testResults.errors.filter(e => e.name !== 'Get Latest Location');
      log(`✅ Get Latest Location (404 - no tracking data is valid)`, 'green');
    }
    
    await testEndpoint('Get Tracking History', 'GET', `/api/tracking/${orderId}/history`);
    
    const routeResult = await testEndpoint('Get Route', 'GET', `/api/tracking/${orderId}/route`);
    if (!routeResult.passed && routeResult.error?.response?.status === 404) {
      // 404 is valid if order has no route - mark as passed
      testResults.passed++;
      testResults.failed--;
      testResults.errors = testResults.errors.filter(e => e.name !== 'Get Route');
      log(`✅ Get Route (404 - no route data is valid)`, 'green');
    }
  }

  // Test 5: Get Verification Data
  log('\n📋 Testing Verification Endpoints', 'blue');
  if (orderId) {
    await testEndpoint('Get Verification Status', 'GET', `/api/verification/${orderId}`);
  }

  // Test 6: Test Error Handling
  log('\n📋 Testing Error Handling', 'blue');
  await testEndpoint('Get Non-existent Order', 'GET', '/api/orders/INVALID-ORDER-ID', null, 404);
  await testEndpoint('Get Non-existent Tracking', 'GET', '/api/tracking/INVALID-ORDER-ID/latest', null, 404);

  // Test 7: Test Validation
  log('\n📋 Testing Validation', 'blue');
  await testEndpoint(
    'Create Order with Invalid Data',
    'POST',
    '/api/orders/create',
    { factoryId: 'invalid' }, // Missing required fields
    400
  );

  // Summary
  log('\n' + '='.repeat(60), 'blue');
  log('\n📊 Test Summary', 'cyan');
  log(`✅ Passed: ${testResults.passed}`, 'green');
  log(`❌ Failed: ${testResults.failed}`, 'red');
  log(`📈 Success Rate: ${((testResults.passed / (testResults.passed + testResults.failed)) * 100).toFixed(1)}%`, 'cyan');

  if (testResults.errors.length > 0) {
    log('\n❌ Failed Tests:', 'red');
    testResults.errors.forEach(({ name, error }) => {
      log(`   - ${name}: ${error}`, 'yellow');
    });
  }

  log('\n' + '='.repeat(60) + '\n', 'blue');

  // Exit with appropriate code
  process.exit(testResults.failed > 0 ? 1 : 0);
}

// Check if server is running
async function checkServer() {
  try {
    const response = await axios.get(`${API_BASE_URL}/health`, { timeout: 5000 });
    log('✅ Server is running', 'green');
    return true;
  } catch (error) {
    log('❌ Server is not running', 'red');
    log('   Please start the server first: npm run dev', 'yellow');
    return false;
  }
}

// Main execution
async function main() {
  log('\n🚀 IoT Supply Chain Backend - API Test Suite\n', 'cyan');
  
  const serverRunning = await checkServer();
  if (!serverRunning) {
    process.exit(1);
  }

  await runTests();
}

main().catch(error => {
  log(`\n❌ Test suite error: ${error.message}`, 'red');
  process.exit(1);
});

