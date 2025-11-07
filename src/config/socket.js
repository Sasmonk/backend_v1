import { Server } from 'socket.io';

let io;

/**
 * Initialize Socket.io server
 */
export const initializeSocket = (server) => {
  const allowedOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',')
    : ['http://localhost:3000', 'http://localhost:3001'];

  io = new Server(server, {
    cors: {
      origin: allowedOrigins,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  // Connection handling
  io.on('connection', (socket) => {
    console.log(`✅ Client connected: ${socket.id}`);

    // Join order room
    socket.on('join:order', (orderId) => {
      socket.join(`order:${orderId}`);
      console.log(`Client ${socket.id} joined order:${orderId}`);
    });

    // Leave order room
    socket.on('leave:order', (orderId) => {
      socket.leave(`order:${orderId}`);
      console.log(`Client ${socket.id} left order:${orderId}`);
    });

    // Join factory room
    socket.on('join:factory', (factoryId) => {
      socket.join(`factory:${factoryId}`);
      console.log(`Client ${socket.id} joined factory:${factoryId}`);
    });

    // Join customer room
    socket.on('join:customer', (customerId) => {
      socket.join(`customer:${customerId}`);
      console.log(`Client ${socket.id} joined customer:${customerId}`);
    });

    // Request latest location
    socket.on('request:location', (orderId) => {
      // This can trigger a location fetch from the server
      socket.emit('location:requested', { orderId });
    });

    // Disconnect handling
    socket.on('disconnect', () => {
      console.log(`❌ Client disconnected: ${socket.id}`);
    });

    // Error handling
    socket.on('error', (error) => {
      console.error('Socket error:', error);
    });
  });

  return io;
};

/**
 * Get Socket.io instance
 */
export const getIO = () => {
  if (!io) {
    throw new Error('Socket.io not initialized');
  }
  return io;
};

/**
 * Emit order created event
 */
export const emitOrderCreated = (orderId, orderData) => {
  if (io) {
    io.to(`factory:${orderData.factoryId}`).emit('order:created', {
      orderId,
      order: orderData,
    });
  }
};

/**
 * Emit order status update
 */
export const emitOrderStatusUpdate = (orderId, status, orderData) => {
  if (io) {
    io.to(`order:${orderId}`).emit('order:status_updated', {
      orderId,
      status,
      order: orderData,
    });
  }
};

/**
 * Emit location update
 */
export const emitLocationUpdate = (orderId, locationData) => {
  if (io) {
    io.to(`order:${orderId}`).emit('tracking:location_updated', {
      orderId,
      location: locationData,
    });
  }
};

/**
 * Emit verification started
 */
export const emitVerificationStarted = (orderId, verificationData) => {
  if (io) {
    io.to(`order:${orderId}`).emit('verification:started', {
      orderId,
      verification: verificationData,
    });
  }
};

/**
 * Emit item scanned
 */
export const emitItemScanned = (orderId, scannedItem, progress) => {
  if (io) {
    io.to(`order:${orderId}`).emit('verification:item_scanned', {
      orderId,
      scannedItem,
      progress,
    });
  }
};

/**
 * Emit verification completed
 */
export const emitVerificationCompleted = (orderId, result) => {
  if (io) {
    io.to(`order:${orderId}`).emit('verification:completed', {
      orderId,
      result,
    });
    
    // Also notify factory if there are missing items
    if (result.missingItems && result.missingItems.length > 0) {
      io.to(`factory:${result.factoryId}`).emit('verification:completed', {
        orderId,
        result,
      });
    }
  }
};

/**
 * Emit missing items report
 */
export const emitMissingItemsReport = (factoryId, orderId, missingItems) => {
  if (io) {
    io.to(`factory:${factoryId}`).emit('missing:report_sent', {
      orderId,
      missingItems,
    });
  }
};

