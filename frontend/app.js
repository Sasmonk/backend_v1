const $ = (id) => document.getElementById(id);
const out = (id, data) => {
  const el = $(id);
  const formatted = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
  el.textContent = formatted;
};

const getBaseUrl = () => $("baseUrl").value.trim().replace(/\/+$/, '');
const headers = { 'Content-Type': 'application/json' };

const handle = async (action, fn) => {
  try {
    await fn();
  } catch (error) {
    const detail = error.response ? {
      status: error.response.status,
      data: error.response.data,
    } : { message: error.message };
    out(action, detail);
  }
};

const listOrders = async () => {
  await handle('outOrders', async () => {
    const res = await fetch(`${getBaseUrl()}/api/orders`);
    const data = await res.json();
    out('outOrders', data);
  });
};

const showLatestOrder = async () => {
  await handle('outOrders', async () => {
    const res = await fetch(`${getBaseUrl()}/api/orders?limit=1`);
    const data = await res.json();
    if (data?.data?.length) {
      const order = data.data[0];
      out('outOrders', order);
      $("trackOrderId").value = order.orderId;
      $("trackTruckId").value = order.truckId || '';
      $("verOrderId").value = order.orderId;
      if (order.factoryId?._id) $("createFactoryId").value = order.factoryId._id;
      if (order.customerId?._id) $("createCustomerId").value = order.customerId._id;
    } else {
      out('outOrders', 'No orders found. Create one first.');
    }
  });
};

const createOrder = async () => {
  await handle('outCreate', async () => {
    const payload = {
      factoryId: $("createFactoryId").value.trim(),
      customerId: $("createCustomerId").value.trim(),
      truckId: $("createTruckId").value.trim() || undefined,
      estimatedDelivery: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
      items: JSON.parse($("createItems").value || '[]'),
    };
    const res = await fetch(`${getBaseUrl()}/api/orders/create`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    out('outCreate', data);
    if (data?.data) {
      $("trackOrderId").value = data.data.orderId;
      $("trackTruckId").value = data.data.truckId || payload.truckId;
      $("verOrderId").value = data.data.orderId;
      if (data.data.factoryId) $("createFactoryId").value = data.data.factoryId;
      if (data.data.customerId) $("createCustomerId").value = data.data.customerId;
    }
  });
};

const sendTracking = async () => {
  await handle('outTracking', async () => {
    const payload = {
      orderId: $("trackOrderId").value.trim(),
      truckId: $("trackTruckId").value.trim(),
      latitude: parseFloat($("trackLat").value),
      longitude: parseFloat($("trackLng").value),
      speed: parseFloat($("trackSpeed").value),
      batteryLevel: parseFloat($("trackBattery").value),
      heading: 90,
      accuracy: 10,
      timestamp: new Date().toISOString(),
    };
    const res = await fetch(`${getBaseUrl()}/api/tracking/update`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    out('outTracking', await res.json());
  });
};

const trackingLatest = async () => {
  await handle('outTracking', async () => {
    const orderId = $("trackOrderId").value.trim();
    const res = await fetch(`${getBaseUrl()}/api/tracking/${orderId}/latest`);
    out('outTracking', await res.json());
  });
};

const trackingHistory = async () => {
  await handle('outTracking', async () => {
    const orderId = $("trackOrderId").value.trim();
    const res = await fetch(`${getBaseUrl()}/api/tracking/${orderId}/history`);
    out('outTracking', await res.json());
  });
};

const trackingRoute = async () => {
  await handle('outTracking', async () => {
    const orderId = $("trackOrderId").value.trim();
    const res = await fetch(`${getBaseUrl()}/api/tracking/${orderId}/route`);
    out('outTracking', await res.json());
  });
};

const trackingETA = async () => {
  await handle('outTracking', async () => {
    const orderId = $("trackOrderId").value.trim();
    const res = await fetch(`${getBaseUrl()}/api/tracking/${orderId}/eta`, {
      method: 'POST',
      headers,
    });
    out('outTracking', await res.json());
  });
};

const verificationStart = async () => {
  await handle('outVerification', async () => {
    const payload = {
      orderId: $("verOrderId").value.trim(),
      verifiedBy: $("verVerifiedBy").value.trim() || 'Demo User',
    };
    const res = await fetch(`${getBaseUrl()}/api/verification/start`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    out('outVerification', await res.json());
  });
};

const verificationScan = async () => {
  await handle('outVerification', async () => {
    const payload = {
      orderId: $("verOrderId").value.trim(),
      rfidTag: $("verScanTag").value.trim(),
      latitude: parseFloat($("verLat").value),
      longitude: parseFloat($("verLng").value),
    };
    const res = await fetch(`${getBaseUrl()}/api/verification/scan`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    out('outVerification', await res.json());
  });
};

const verificationComplete = async () => {
  await handle('outVerification', async () => {
    const payload = {
      orderId: $("verOrderId").value.trim(),
      notes: $("verNotes").value.trim(),
    };
    const res = await fetch(`${getBaseUrl()}/api/verification/complete`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    out('outVerification', await res.json());
  });
};

const verificationGet = async () => {
  await handle('outVerification', async () => {
    const orderId = $("verOrderId").value.trim();
    const res = await fetch(`${getBaseUrl()}/api/verification/${orderId}`);
    out('outVerification', await res.json());
  });
};

const verificationReportMissing = async () => {
  await handle('outVerification', async () => {
    const orderId = $("verOrderId").value.trim();
    const body = {
      missingItems: [],
      notes: 'Reported via playground UI',
      reportedBy: $("verVerifiedBy").value.trim() || 'Demo User',
    };
    const res = await fetch(`${getBaseUrl()}/api/verification/${orderId}/report-missing`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    out('outVerification', await res.json());
  });
};

const healthCheck = async () => {
  await handle('outHealth', async () => {
    const res = await fetch(`${getBaseUrl()}/health`);
    out('outHealth', await res.json());
  });
};

window.addEventListener('DOMContentLoaded', () => {
  $("btnHealth").addEventListener('click', healthCheck);
  $("btnListOrders").addEventListener('click', listOrders);
  $("btnLastOrder").addEventListener('click', showLatestOrder);
  $("btnCreateOrder").addEventListener('click', createOrder);
  $("btnSendTracking").addEventListener('click', sendTracking);
  $("btnTrackingLatest").addEventListener('click', trackingLatest);
  $("btnTrackingHistory").addEventListener('click', trackingHistory);
  $("btnTrackingRoute").addEventListener('click', trackingRoute);
  $("btnTrackingETA").addEventListener('click', trackingETA);
  $("btnVerStart").addEventListener('click', verificationStart);
  $("btnVerDetails").addEventListener('click', verificationGet);
  $("btnVerScan").addEventListener('click', verificationScan);
  $("btnVerComplete").addEventListener('click', verificationComplete);
  $("btnVerReportMissing").addEventListener('click', verificationReportMissing);

  // Auto-run health check on load
  healthCheck();
});
