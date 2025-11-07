import mongoose from 'mongoose';
import dotenv from 'dotenv';
import connectDB from '../config/db.js';
import Factory from '../models/Factory.js';
import Customer from '../models/Customer.js';
import Order from '../models/Order.js';
import Tracking from '../models/Tracking.js';
import Verification from '../models/Verification.js';
import { generateOrderId, generateFactoryId, generateCustomerId } from '../utils/idGenerator.js';

dotenv.config();

// Indian city coordinates
const cities = {
  mumbai: { lat: 19.0760, lng: 72.8777 },
  delhi: { lat: 28.6139, lng: 77.2090 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  hyderabad: { lat: 17.3850, lng: 78.4867 },
  chennai: { lat: 13.0827, lng: 80.2707 },
  pune: { lat: 18.5204, lng: 73.8567 },
  kolkata: { lat: 22.5726, lng: 88.3639 },
};

// Product categories and names
const products = {
  Electronics: ['Laptop', 'Smartphone', 'Tablet', 'Headphones', 'Smart Watch', 'Camera'],
  Furniture: ['Office Chair', 'Desk', 'Bookshelf', 'Sofa', 'Dining Table', 'Bed Frame'],
  Clothing: ['T-Shirt', 'Jeans', 'Jacket', 'Shoes', 'Hat', 'Backpack'],
  Appliances: ['Refrigerator', 'Washing Machine', 'Microwave', 'Air Conditioner', 'Television'],
};

const seedDatabase = async () => {
  try {
    await connectDB();

    console.log('🗑️  Clearing existing data...');
    await Factory.deleteMany({});
    await Customer.deleteMany({});
    await Order.deleteMany({});
    await Tracking.deleteMany({});
    await Verification.deleteMany({});
    console.log('✅ Database cleared\n');

    // Seed Factories
    console.log('🏭 Creating factories...');
    const factories = [];
    
    const factory1 = new Factory({
      factoryId: await generateFactoryId(Factory),
      name: 'Mumbai Manufacturing Hub',
      location: {
        address: 'Industrial Area, Andheri East',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400069',
        coordinates: { lat: cities.mumbai.lat, lng: cities.mumbai.lng },
      },
      contactPerson: 'Rajesh Kumar',
      email: 'mumbai@factory.com',
      phone: '+91-22-12345678',
      isActive: true,
    });
    await factory1.save();
    factories.push(factory1);
    console.log(`✅ Created factory: ${factory1.factoryId}`);

    const factory2 = new Factory({
      factoryId: await generateFactoryId(Factory),
      name: 'Delhi Production Center',
      location: {
        address: 'Okhla Industrial Area',
        city: 'Delhi',
        state: 'Delhi',
        pincode: '110020',
        coordinates: { lat: cities.delhi.lat, lng: cities.delhi.lng },
      },
      contactPerson: 'Priya Sharma',
      email: 'delhi@factory.com',
      phone: '+91-11-87654321',
      isActive: true,
    });
    await factory2.save();
    factories.push(factory2);
    console.log(`✅ Created factory: ${factory2.factoryId}`);

    const factory3 = new Factory({
      factoryId: await generateFactoryId(Factory),
      name: 'Bangalore Tech Factory',
      location: {
        address: 'Whitefield Industrial Area',
        city: 'Bangalore',
        state: 'Karnataka',
        pincode: '560066',
        coordinates: { lat: cities.bangalore.lat, lng: cities.bangalore.lng },
      },
      contactPerson: 'Arjun Reddy',
      email: 'bangalore@factory.com',
      phone: '+91-80-11223344',
      isActive: true,
    });
    await factory3.save();
    factories.push(factory3);
    console.log(`✅ Created factory: ${factory3.factoryId}\n`);

    // Seed Customers
    console.log('👥 Creating customers...');
    const customers = [];

    const customerData = [
      { name: 'Hyderabad Retail Store', city: 'hyderabad', email: 'hyderabad@customer.com', phone: '+91-40-11111111' },
      { name: 'Chennai Electronics', city: 'chennai', email: 'chennai@customer.com', phone: '+91-44-22222222' },
      { name: 'Pune Shopping Mall', city: 'pune', email: 'pune@customer.com', phone: '+91-20-33333333' },
      { name: 'Kolkata Wholesale', city: 'kolkata', email: 'kolkata@customer.com', phone: '+91-33-44444444' },
      { name: 'Delhi Mega Store', city: 'delhi', email: 'delhi@customer.com', phone: '+91-11-55555555' },
    ];

    for (const data of customerData) {
      const customer = new Customer({
        customerId: await generateCustomerId(Customer),
        name: data.name,
        location: {
          address: `Main Street, ${data.city}`,
          city: data.city.charAt(0).toUpperCase() + data.city.slice(1),
          state: 'Various',
          pincode: '100001',
          coordinates: { lat: cities[data.city].lat, lng: cities[data.city].lng },
        },
        email: data.email,
        phone: data.phone,
        isActive: true,
      });
      await customer.save();
      customers.push(customer);
      console.log(`✅ Created customer: ${customer.customerId}`);
    }
    console.log('');

    // Seed Orders
    console.log('📦 Creating orders...');
    const orders = [];
    const statuses = ['created', 'dispatched', 'in_transit', 'delivered', 'verified', 'completed', 'disputed'];
    const categories = Object.keys(products);

    for (let i = 0; i < 10; i++) {
      const factory = factories[Math.floor(Math.random() * factories.length)];
      const customer = customers[Math.floor(Math.random() * customers.length)];
      const status = statuses[Math.min(i, statuses.length - 1)];
      const numItems = Math.floor(Math.random() * 6) + 3; // 3-8 items

      const orderItems = [];
      const usedRfidTags = new Set();

      for (let j = 0; j < numItems; j++) {
        const category = categories[Math.floor(Math.random() * categories.length)];
        const productName = products[category][Math.floor(Math.random() * products[category].length)];
        let rfidTag;
        do {
          rfidTag = `RFID-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
        } while (usedRfidTags.has(rfidTag));
        usedRfidTags.add(rfidTag);

        orderItems.push({
          productId: `PROD-${String(j + 1).padStart(3, '0')}`,
          productName,
          rfidTag,
          quantity: 1,
          category,
        });
      }

      const order = new Order({
        orderId: await generateOrderId(Order),
        factoryId: factory._id,
        customerId: customer._id,
        items: orderItems,
        status,
        truckId: `TRK-${String(i + 1).padStart(3, '0')}`,
        dispatchedAt: status !== 'created' ? new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000) : undefined,
        estimatedDelivery: new Date(Date.now() + Math.random() * 3 * 24 * 60 * 60 * 1000),
        deliveredAt: ['delivered', 'verified', 'completed'].includes(status) ? new Date(Date.now() - Math.random() * 2 * 24 * 60 * 60 * 1000) : undefined,
        verifiedAt: ['verified', 'completed'].includes(status) ? new Date(Date.now() - Math.random() * 1 * 24 * 60 * 60 * 1000) : undefined,
      });

      await order.save();
      orders.push(order);
      console.log(`✅ Created order: ${order.orderId} (${status})`);
    }
    console.log('');

    // Seed Tracking Data
    console.log('📍 Creating tracking data...');
    let trackingCount = 0;

    for (const order of orders) {
      if (['dispatched', 'in_transit', 'delivered'].includes(order.status)) {
        const factory = factories.find(f => f._id.toString() === order.factoryId.toString());
        const customer = customers.find(c => c._id.toString() === order.customerId.toString());

        if (factory && customer) {
          const numPoints = Math.floor(Math.random() * 10) + 5; // 5-15 points
          const startTime = order.dispatchedAt || new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

          for (let i = 0; i < numPoints; i++) {
            const progress = i / (numPoints - 1);
            const lat = factory.location.coordinates.lat + (customer.location.coordinates.lat - factory.location.coordinates.lat) * progress + (Math.random() - 0.5) * 0.1;
            const lng = factory.location.coordinates.lng + (customer.location.coordinates.lng - factory.location.coordinates.lng) * progress + (Math.random() - 0.5) * 0.1;

            const tracking = new Tracking({
              orderId: order._id,
              truckId: order.truckId,
              location: {
                type: 'Point',
                coordinates: [lng, lat],
              },
              latitude: lat,
              longitude: lng,
              speed: Math.floor(Math.random() * 60) + 30, // 30-90 km/h
              heading: Math.floor(Math.random() * 360),
              accuracy: Math.floor(Math.random() * 20) + 5, // 5-25 meters
              batteryLevel: Math.floor(Math.random() * 30) + 70, // 70-100%
              timestamp: new Date(startTime.getTime() + i * 30 * 60 * 1000), // Every 30 minutes
              status: i === numPoints - 1 ? 'stopped' : 'active',
            });

            await tracking.save();
            trackingCount++;
          }
        }
      }
    }
    console.log(`✅ Created ${trackingCount} tracking records\n`);

    // Seed Verifications
    console.log('✅ Creating verifications...');
    let verificationCount = 0;

    for (const order of orders) {
      if (['delivered', 'verified', 'completed', 'disputed'].includes(order.status)) {
        const verification = new Verification({
          orderId: order._id,
          expectedItems: order.items,
          verificationStatus: order.status === 'disputed' ? 'disputed' : 'completed',
          verifiedBy: 'Customer Representative',
          startedAt: order.deliveredAt,
          completedAt: order.verifiedAt || new Date(),
        });

        // Simulate scanned items (some may be missing for disputed orders)
        const scannedCount = order.status === 'disputed'
          ? Math.floor(order.items.length * 0.7) // 70% scanned
          : order.items.length;

        for (let i = 0; i < scannedCount; i++) {
          const baseDate = order.deliveredAt || order.createdAt || new Date();
          verification.scannedItems.push({
            rfidTag: order.items[i].rfidTag,
            productId: order.items[i].productId,
            productName: order.items[i].productName,
            scannedAt: new Date(baseDate.getTime() + i * 60000), // 1 minute apart
          });
        }

        // Add missing items for disputed orders
        if (order.status === 'disputed') {
          for (let i = scannedCount; i < order.items.length; i++) {
            verification.missingItems.push({
              productId: order.items[i].productId,
              productName: order.items[i].productName,
              rfidTag: order.items[i].rfidTag,
              quantity: 1,
            });
          }
        }

        await verification.save();
        verificationCount++;
        console.log(`✅ Created verification for order: ${order.orderId}`);
      }
    }
    console.log(`✅ Created ${verificationCount} verifications\n`);

    console.log('🎉 Database seeding completed successfully!');
    console.log(`\nSummary:`);
    console.log(`- Factories: ${factories.length}`);
    console.log(`- Customers: ${customers.length}`);
    console.log(`- Orders: ${orders.length}`);
    console.log(`- Tracking records: ${trackingCount}`);
    console.log(`- Verifications: ${verificationCount}`);

    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding error:', error);
    process.exit(1);
  }
};

seedDatabase();

