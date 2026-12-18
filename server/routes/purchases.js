const router = require('express').Router();
const Purchase = require('../models/Purchase');
const Product = require('../models/Product');
const StockMovement = require('../models/StockMovement');
const { protect, allowRoles } = require('../middleware/auth');

const r2 = (n) => Math.round(n * 100) / 100;

router.use(protect, allowRoles('admin', 'user'));

router.post('/', async (req, res) => {
  try {
    const { supplier, items, invoiceNo, date } = req.body;
    if (!supplier || !items?.length)
      return res.status(400).json({ message: 'Supplier and at least one item are required' });

    // 1. Validate and calculate every line
    const lines = [];
    for (const it of items) {
      const product = await Product.findById(it.product);
      if (!product) return res.status(400).json({ message: 'Product not found' });
      const qty = Number(it.qty);
      const cost = Number(it.costPrice);
      if (!(qty > 0) || !(cost >= 0))
        return res.status(400).json({ message: `Invalid quantity or price for ${product.name}` });
      const taxable = r2(qty * cost);
      const gst = r2((taxable * product.gstRate) / 100);
      lines.push({
        product: product._id, name: product.name, qty, costPrice: cost,
        gstRate: product.gstRate, taxable, gst, total: r2(taxable + gst),
      });
    }

    const subtotal = r2(lines.reduce((s, l) => s + l.taxable, 0));
    const gstTotal = r2(lines.reduce((s, l) => s + l.gst, 0));

    // 2. Save the purchase
    const count = await Purchase.countDocuments();
    const purchase = await Purchase.create({
      purchaseNo: `PUR-${String(count + 1).padStart(5, '0')}`,
      supplier, invoiceNo, date: date || Date.now(),
      items: lines, subtotal, gstTotal, grandTotal: r2(subtotal + gstTotal),
      createdBy: req.user._id,
    });

    // 3. Increase stock and log each movement
    for (const l of lines) {
      const updated = await Product.findByIdAndUpdate(
        l.product,
        { $inc: { quantity: l.qty }, costPrice: l.costPrice },
        { new: true }
      );
      await StockMovement.create({
        product: l.product, type: 'IN', qty: l.qty, balanceAfter: updated.quantity,
        refType: 'Purchase', refId: purchase._id, refNo: purchase.purchaseNo, user: req.user._id,
      });
    }

    res.status(201).json(purchase);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

router.get('/', async (req, res) => {
  res.json(await Purchase.find().populate('supplier', 'name').sort('-createdAt'));
});

module.exports = router;