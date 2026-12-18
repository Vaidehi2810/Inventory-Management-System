const router = require('express').Router();
const Order = require('../models/Order');
const Product = require('../models/Product');
const StockMovement = require('../models/StockMovement');
const Notification = require('../models/Notification');
const { sendDispatchEmail } = require('../utils/mailer');
const { protect, allowRoles } = require('../middleware/auth');

router.use(protect);

async function nextOrderNo() {
  const latest = await Order.findOne().sort('-createdAt').select('orderNo');
  const match = latest?.orderNo?.match(/ORD-(\d+)/);
  const nextNum = match ? Number(match[1]) + 1 : (await Order.countDocuments()) + 1;
  return `ORD-${String(nextNum).padStart(5, '0')}`;
}

function populateOrder(query) {
  return query
    .populate('customer', 'name email phone')
    .populate('items.product', 'name barcode sku hsn gstRate');
}

async function deductOrderStock(order, userId) {
  if (order.stockProcessed) return;
  for (const item of order.items) {
    const product = await Product.findById(item.product);
    if (!product || product.quantity < item.quantity) {
      throw new Error(`Not enough stock for ${item.name}`);
    }
  }
  for (const item of order.items) {
    const product = await Product.findByIdAndUpdate(
      item.product,
      { $inc: { quantity: -item.quantity } },
      { new: true },
    );
    await StockMovement.create({
      product: item.product,
      type: 'OUT',
      qty: item.quantity,
      balanceAfter: product.quantity,
      refType: 'Order',
      refId: order._id,
      refNo: order.orderNo,
      user: userId,
    });
  }
  order.stockProcessed = true;
}

async function restoreOrderStock(order, userId) {
  for (const item of order.items) {
    const product = await Product.findByIdAndUpdate(
      item.product,
      { $inc: { quantity: item.quantity } },
      { new: true },
    );
    if (product) {
      await StockMovement.create({
        product: item.product,
        type: 'IN',
        qty: item.quantity,
        balanceAfter: product.quantity,
        refType: 'Return',
        refId: order._id,
        refNo: order.orderNo,
        note: order.returnInfo?.reason || 'Customer product return',
        user: userId,
      });
    }
  }
}

async function createDispatchNotification(order) {
  const populated = await order.populate('customer', 'name email phone');
  const customer = populated.customer;
  if (!customer?._id) return;

  const riderLine = `Driver: ${order.deliveryBoy.name} (${order.deliveryBoy.phone}), Vehicle: ${order.deliveryBoy.vehicleNo}`;
  const mailResult = await sendDispatchEmail({
    to: customer.email,
    customerName: customer.name,
    orderNo: order.orderNo,
    dispatchNo: order.dispatchNo,
    deliveryBoy: order.deliveryBoy,
    address: order.shippingAddress?.address,
  });

  await Notification.create({
    user: customer._id,
    order: order._id,
    orderNo: order.orderNo,
    title: `Order ${order.orderNo} Dispatched`,
    message: `Your order (${order.dispatchNo}) is out for delivery. ${riderLine}. Open Order Tracking Map to follow live route.`,
    emailSent: Boolean(mailResult.sent),
  });
}

const DEFAULT_NOTES = {
  Placed: 'Order placed by customer',
  Processing: 'Order verified and stock allocated for packing',
  Dispatched: 'Order dispatched for delivery',
  Delivered: 'Order delivered to customer',
  Cancelled: 'Order cancelled',
};

router.post('/', allowRoles('customer'), async (req, res) => {
  try {
    const productIds = [...new Set((req.body.items || []).map((item) => item.product))];
    if (!productIds.length) return res.status(400).json({ message: 'At least one item is required' });

    const products = await Product.find({ _id: { $in: productIds } });
    const productMap = new Map(products.map((product) => [String(product._id), product]));
    const items = [];

    for (const requested of req.body.items) {
      const product = productMap.get(String(requested.product));
      const quantity = Number(requested.quantity || 1);
      if (!product) return res.status(400).json({ message: 'One or more products no longer exist' });
      if (!Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({ message: 'Item quantity must be a positive integer' });
      }
      if (product.quantity < quantity) {
        return res.status(400).json({ message: `Not enough stock for ${product.name}` });
      }
      items.push({
        product: product._id,
        name: product.name,
        sku: product.sku || '',
        barcode: product.barcode || '',
        hsn: product.hsn || '',
        gstRate: product.gstRate ?? 18,
        quantity,
        price: product.sellPrice,
      });
    }

    const shippingAddress = req.body.shippingAddress || {};
    const orderNo = await nextOrderNo();
    const invoiceNo = `INV-${orderNo.replace('ORD-', '')}`;
    const order = await Order.create({
      orderNo,
      invoiceNo,
      customer: req.user._id,
      items,
      subtotal: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
      status: 'Placed',
      shippingAddress: {
        address: shippingAddress.address || req.user.address || 'Standard Delivery Address',
        city: shippingAddress.city || 'Ahmedabad',
        pincode: shippingAddress.pincode || '',
        phone: shippingAddress.phone || req.user.phone || '',
        lat: typeof shippingAddress.lat === 'number' ? shippingAddress.lat : undefined,
        lng: typeof shippingAddress.lng === 'number' ? shippingAddress.lng : undefined,
      },
      statusHistory: [
        {
          status: 'Placed',
          note: 'Order placed by customer',
          updatedByName: req.user.name,
          timestamp: new Date(),
        },
      ],
    });

    const full = await populateOrder(Order.findById(order._id));
    res.status(201).json(full);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/mine', allowRoles('customer'), async (req, res) => {
  res.json(await populateOrder(Order.find({ customer: req.user._id }).sort('-createdAt')));
});

router.get('/notifications/mine', allowRoles('customer'), async (req, res) => {
  res.json(await Notification.find({ user: req.user._id }).sort('-createdAt').limit(30));
});

router.patch('/notifications/:notifId/read', allowRoles('customer'), async (req, res) => {
  await Notification.findOneAndUpdate(
    { _id: req.params.notifId, user: req.user._id },
    { read: true },
  );
  res.json({ ok: true });
});

router.get('/', allowRoles('admin', 'user'), async (req, res) => {
  res.json(await populateOrder(Order.find().sort('-createdAt')));
});

router.patch('/:id/status', allowRoles('admin', 'user'), async (req, res) => {
  try {
    const allowed = ['Placed', 'Processing', 'Dispatched', 'Delivered', 'Cancelled'];
    const { status, deliveryBoy, note, shippingAddress } = req.body;
    if (!allowed.includes(status)) return res.status(400).json({ message: 'Invalid status' });

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (order.status === 'Delivered') {
      return res.status(400).json({ message: 'Delivered orders are locked and cannot be edited.' });
    }

    if (status === 'Dispatched') {
      const driverName = (deliveryBoy?.name ?? order.deliveryBoy?.name ?? '').trim();
      const driverPhone = (deliveryBoy?.phone ?? order.deliveryBoy?.phone ?? '').trim();
      const vehicleNo = (deliveryBoy?.vehicleNo ?? order.deliveryBoy?.vehicleNo ?? '').trim();
      if (!driverName || !driverPhone || !vehicleNo) {
        return res.status(400).json({
          message: 'Driver name, driver mobile number, and vehicle number are mandatory for dispatch.',
        });
      }
      order.deliveryBoy = { name: driverName, phone: driverPhone, vehicleNo };
      if (!order.dispatchNo) {
        order.dispatchNo = `DSP-${order.orderNo.replace('ORD-', '')}`;
      }
      if (!order.dispatchedAt) {
        order.dispatchedAt = new Date();
      }
    }

    if ((status === 'Processing' || status === 'Dispatched') && !order.stockProcessed) {
      try {
        await deductOrderStock(order, req.user._id);
      } catch (stockErr) {
        return res.status(400).json({ message: stockErr.message });
      }
    }

    if (status === 'Delivered') {
      if (!order.dispatchNo) {
        order.dispatchNo = `DSP-${order.orderNo.replace('ORD-', '')}`;
      }
      order.deliveredAt = new Date();
    }

    if (shippingAddress) {
      order.shippingAddress = {
        ...order.shippingAddress?.toObject?.(),
        ...shippingAddress,
      };
    }

    const previousStatus = order.status;
    const wasDispatched = previousStatus === 'Dispatched';
    order.status = status;
    if (!order.invoiceNo) {
      order.invoiceNo = `INV-${order.orderNo.replace('ORD-', '')}`;
    }

    const historyNote = note?.trim()
      || (status === 'Dispatched' && order.deliveryBoy?.name
        ? `Dispatched via ${order.deliveryBoy.name} (${order.deliveryBoy.phone}) · Vehicle ${order.deliveryBoy.vehicleNo}`
        : DEFAULT_NOTES[status]);

    if (previousStatus !== status) {
      order.statusHistory.push({
        status,
        note: historyNote,
        updatedByName: req.user.name,
        timestamp: new Date(),
      });
    }

    await order.save();
    if (status === 'Dispatched' && !wasDispatched) {
      await createDispatchNotification(order);
    }

    res.json(await populateOrder(Order.findById(order._id)));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.patch('/:id/dispatch', allowRoles('admin', 'user'), async (req, res) => {
  try {
    const { deliveryBoy, note } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (order.status === 'Delivered') {
      return res.status(400).json({ message: 'Delivered orders are locked and cannot be edited.' });
    }

    if (!deliveryBoy?.name?.trim() || !deliveryBoy?.phone?.trim() || !deliveryBoy?.vehicleNo?.trim()) {
      return res.status(400).json({
        message: 'Driver name, driver mobile number, and vehicle number are all mandatory.',
      });
    }

    if (!order.stockProcessed) {
      try {
        await deductOrderStock(order, req.user._id);
      } catch (stockErr) {
        return res.status(400).json({ message: stockErr.message });
      }
    }

    order.deliveryBoy = {
      name: deliveryBoy.name.trim(),
      phone: deliveryBoy.phone.trim(),
      vehicleNo: deliveryBoy.vehicleNo.trim(),
    };
    if (!order.dispatchNo) {
      order.dispatchNo = `DSP-${order.orderNo.replace('ORD-', '')}`;
    }
    if (!order.invoiceNo) {
      order.invoiceNo = `INV-${order.orderNo.replace('ORD-', '')}`;
    }
    order.dispatchedAt = order.dispatchedAt || new Date();
    const wasDispatched = order.status === 'Dispatched';
    order.status = 'Dispatched';
    if (!wasDispatched) {
      order.statusHistory.push({
        status: 'Dispatched',
        note:
          note?.trim() ||
          `Assigned to driver ${order.deliveryBoy.name} (${order.deliveryBoy.phone}) · Vehicle ${order.deliveryBoy.vehicleNo}`,
        updatedByName: req.user.name,
        timestamp: new Date(),
      });
    }

    await order.save();
    if (!wasDispatched) await createDispatchNotification(order);

    res.json(await populateOrder(Order.findById(order._id)));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Customer rating for delivered order
router.post('/:id/rate', allowRoles('customer'), async (req, res) => {
  try {
    const stars = Number(req.body.stars);
    const comment = (req.body.comment || '').trim();
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
      return res.status(400).json({ message: 'Please select a rating between 1 and 5 stars.' });
    }

    const order = await Order.findOne({ _id: req.params.id, customer: req.user._id });
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.status !== 'Delivered') {
      return res.status(400).json({ message: 'You can rate an order after it is delivered.' });
    }

    order.rating = { stars, comment, ratedAt: new Date() };
    await order.save();
    res.json(await populateOrder(Order.findById(order._id)));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Return product workflow (Customer initiates request, Admin completes/approves return)
router.post('/:id/return', allowRoles('customer', 'admin'), async (req, res) => {
  try {
    const reason = (req.body.reason || '').trim();
    if (!reason) return res.status(400).json({ message: 'Return reason is required.' });

    const filter = req.user.role === 'customer'
      ? { _id: req.params.id, customer: req.user._id }
      : { _id: req.params.id };
    const order = await Order.findOne(filter);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.status !== 'Delivered') {
      return res.status(400).json({ message: 'Only delivered orders can be returned.' });
    }
    if (order.returnInfo?.status === 'Returned') {
      return res.status(400).json({ message: 'This order has already been returned.' });
    }

    if (req.user.role === 'admin') {
      order.returnInfo = {
        status: 'Returned',
        reason,
        requestedAt: order.returnInfo?.requestedAt || new Date(),
        processedAt: new Date(),
      };
      await restoreOrderStock(order, req.user._id);
      order.statusHistory.push({
        status: 'Returned',
        note: `Product return processed: ${reason}`,
        updatedByName: req.user.name,
        timestamp: new Date(),
      });
    } else {
      order.returnInfo = {
        status: 'Requested',
        reason,
        requestedAt: new Date(),
      };
      order.statusHistory.push({
        status: 'Return Requested',
        note: `Customer requested return: ${reason}`,
        updatedByName: req.user.name,
        timestamp: new Date(),
      });
    }

    await order.save();
    res.json(await populateOrder(Order.findById(order._id)));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
