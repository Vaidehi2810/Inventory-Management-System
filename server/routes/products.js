const router = require('express').Router();
const Product = require('../models/Product');
const { protect, allowRoles } = require('../middleware/auth');

const BULK_CHUNK_SIZE = 500;
const MAX_IMPORT_ROWS = 2000;

// Create (admin only). Barcode is auto-generated if not given
router.post('/', protect, allowRoles('admin'), async (req, res) => {
  try {
    const data = { ...req.body };
    const requiredText = ['name', 'sku', 'category', 'hsn'];
    for (const field of requiredText) {
      if (!String(data[field] ?? '').trim()) {
        return res.status(400).json({ message: `${field.toUpperCase()} is required` });
      }
      data[field] = String(data[field]).trim();
    }
    const requiredNums = ['gstRate', 'costPrice', 'sellPrice', 'quantity', 'minStock'];
    for (const field of requiredNums) {
      if (data[field] === undefined || data[field] === '' || Number.isNaN(Number(data[field])) || Number(data[field]) < 0) {
        return res.status(400).json({ message: `Valid ${field} is required` });
      }
      data[field] = Number(data[field]);
    }
    if (!data.barcode) data.barcode = String(Date.now()).slice(-12);
    const product = await Product.create(data);
    res.status(201).json(product);
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
});

// Bulk Import Excel/CSV parsed rows (up to ~2,000+ records) using chunked bulkWrite
router.post('/bulk-import', protect, allowRoles('admin'), async (req, res) => {
  try {
    const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
    if (!rows.length) {
      return res.status(400).json({ message: 'No rows provided for import.' });
    }
    if (rows.length > MAX_IMPORT_ROWS) {
      return res.status(400).json({ message: `Maximum ${MAX_IMPORT_ROWS} rows per upload.` });
    }

    const errors = [];
    const ops = [];
    const baseTs = Date.now();

    rows.forEach((raw, idx) => {
      const rowNum = idx + 2; // Excel row assuming header is row 1
      const name = String(raw.name ?? raw.Name ?? '').trim();
      const sku = String(raw.sku ?? raw.SKU ?? '').trim();
      const category = String(raw.category ?? raw.Category ?? 'General').trim() || 'General';
      const hsn = String(raw.hsn ?? raw.HSN ?? '').trim();
      const gstRate = Number(raw.gstRate ?? raw.GST ?? raw['GST %'] ?? 18);
      const costPrice = Number(raw.costPrice ?? raw['Cost Price'] ?? 0);
      const sellPrice = Number(raw.sellPrice ?? raw['Selling Price'] ?? raw.Price ?? 0);
      const quantity = Number(raw.quantity ?? raw.Quantity ?? raw.Stock ?? 0);
      const minStock = Number(raw.minStock ?? raw['Min Stock'] ?? 5);
      const barcodeRaw = String(raw.barcode ?? raw.Barcode ?? '').trim();
      const imageUrl = String(raw.imageUrl ?? raw['Image URL'] ?? '').trim();

      if (!name || !sku || !String(raw.hsn ?? raw.HSN ?? '').trim()) {
        errors.push({ row: rowNum, message: 'Name, SKU and HSN are required' });
        return;
      }
      if ([gstRate, costPrice, sellPrice, quantity, minStock].some((n) => Number.isNaN(n) || n < 0)) {
        errors.push({ row: rowNum, message: `Invalid numeric field for SKU ${sku}` });
        return;
      }

      const barcode = barcodeRaw || `${String(baseTs).slice(-7)}${String(idx + 1).padStart(5, '0')}`;
      ops.push({
        updateOne: {
          filter: { sku },
          update: {
            $set: {
              name,
              sku,
              category,
              hsn,
              gstRate,
              costPrice,
              sellPrice,
              quantity,
              minStock,
              ...(imageUrl ? { imageUrl } : {}),
            },
            $setOnInsert: { barcode },
          },
          upsert: true,
        },
      });
    });

    let insertedCount = 0;
    let updatedCount = 0;

    for (let i = 0; i < ops.length; i += BULK_CHUNK_SIZE) {
      const chunk = ops.slice(i, i + BULK_CHUNK_SIZE);
      try {
        const result = await Product.bulkWrite(chunk, { ordered: false });
        insertedCount += result.upsertedCount || 0;
        updatedCount += result.modifiedCount || 0;
      } catch (bulkErr) {
        if (bulkErr.result) {
          insertedCount += bulkErr.result.nUpserted || 0;
          updatedCount += bulkErr.result.nModified || 0;
        }
        const writeErrors = bulkErr.writeErrors || [];
        writeErrors.forEach((we) => {
          errors.push({
            row: i + (we.index ?? 0) + 2,
            message: we.errmsg || 'Duplicate barcode/SKU conflict',
          });
        });
      }
    }

    res.status(201).json({
      totalRows: rows.length,
      processedCount: ops.length,
      insertedCount,
      updatedCount,
      failedCount: errors.length,
      errors: errors.slice(0, 50),
    });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

// List (admin, staff/user, and customer)
router.get('/', protect, allowRoles('admin', 'user', 'customer'), async (req, res) => {
  const { search } = req.query;
  const filter = search
    ? {
        $or: [
          { name: new RegExp(search, 'i') },
          { sku: new RegExp(search, 'i') },
          { barcode: search },
        ],
      }
    : {};
  res.json(await Product.find(filter).sort('-createdAt'));
});

// Find by barcode (used for scanning)
router.get('/barcode/:code', protect, allowRoles('admin', 'user'), async (req, res) => {
  const product = await Product.findOne({ barcode: req.params.code });
  if (!product) return res.status(404).json({ message: 'Product not found' });
  res.json(product);
});

router.put('/:id', protect, allowRoles('admin', 'user'), async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!product) return res.status(404).json({ message: 'Not found' });
    res.json(product);
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
});

router.delete('/:id', protect, allowRoles('admin'), async (req, res) => {
  await Product.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
});

module.exports = router;
