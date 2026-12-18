const router = require('express').Router();
const StockMovement = require('../models/StockMovement');
const Product = require('../models/Product');
const { protect, allowRoles } = require('../middleware/auth');

router.get('/movements', protect, allowRoles('admin', 'user'), async (req, res) => {
  const filter = {};
  if (['IN', 'OUT', 'ADJUST'].includes(req.query.type)) {
    filter.type = req.query.type;
  }
  res.json(
    await StockMovement.find(filter)
      .populate('product', 'name barcode sku')
      .populate('user', 'name role')
      .sort('-createdAt')
      .limit(300)
  );
});

router.post('/adjust', protect, allowRoles('admin', 'user'), async (req, res) => {
  try {
    const { product, type, qty, note } = req.body;
    const amount = Number(qty);
    if (!product || !['IN', 'OUT'].includes(type) || !Number.isInteger(amount) || amount < 1) {
      return res.status(400).json({ message: 'Valid product, type and quantity are required' });
    }

    const existing = await Product.findById(product);
    if (!existing) return res.status(404).json({ message: 'Product not found' });
    const nextQuantity = existing.quantity + (type === 'IN' ? amount : -amount);
    if (nextQuantity < 0) {
      return res.status(400).json({ message: 'Stock out quantity exceeds available stock' });
    }

    existing.quantity = nextQuantity;
    await existing.save();
    const movement = await StockMovement.create({
      product,
      type,
      qty: amount,
      balanceAfter: nextQuantity,
      refType: 'Adjustment',
      refNo: `ADJ-${type}-${String(Date.now()).slice(-5)}`,
      note: (note || '').trim(),
      user: req.user._id,
    });
    res.json({ product: existing, movement });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
