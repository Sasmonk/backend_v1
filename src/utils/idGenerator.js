/**
 * ID Generator utilities for generating unique IDs
 */

/**
 * Generate unique Order ID in format: ORD-YYYYMMDD-XXX
 */
export const generateOrderId = async (OrderModel) => {
  const today = new Date();
  const dateStr = today.toISOString().split('T')[0].replace(/-/g, '');
  const prefix = `ORD-${dateStr}-`;

  // Find the latest order with today's prefix
  const latestOrder = await OrderModel.findOne({
    orderId: { $regex: `^${prefix}` }
  }).sort({ orderId: -1 });

  let sequence = 1;
  if (latestOrder) {
    const lastSeq = parseInt(latestOrder.orderId.split('-')[2]);
    sequence = lastSeq + 1;
  }

  return `${prefix}${sequence.toString().padStart(3, '0')}`;
};

/**
 * Generate unique Factory ID in format: FAC-XXX
 */
export const generateFactoryId = async (FactoryModel) => {
  const latestFactory = await FactoryModel.findOne()
    .sort({ factoryId: -1 });

  let sequence = 1;
  if (latestFactory) {
    const seq = parseInt(latestFactory.factoryId.split('-')[1]);
    sequence = seq + 1;
  }

  return `FAC-${sequence.toString().padStart(3, '0')}`;
};

/**
 * Generate unique Customer ID in format: CUST-XXX
 */
export const generateCustomerId = async (CustomerModel) => {
  const latestCustomer = await CustomerModel.findOne()
    .sort({ customerId: -1 });

  let sequence = 1;
  if (latestCustomer) {
    const seq = parseInt(latestCustomer.customerId.split('-')[1]);
    sequence = seq + 1;
  }

  return `CUST-${sequence.toString().padStart(3, '0')}`;
};

