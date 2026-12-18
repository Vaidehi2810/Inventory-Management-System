const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  sku: { type: String, unique: true, sparse: true, trim: true },
  barcode: { type: String, unique: true, trim: true },
  category: { type: String, trim: true },
  hsn: { type: String, trim: true },
  gstRate: { type: Number, default: 18 },
  costPrice: { type: Number, default: 0 },
  sellPrice: { type: Number, default: 0 },
  quantity: { type: Number, default: 0 },
  minStock: { type: Number, default: 5 },
  imageUrl: { type: String, default: '' },
}, { timestamps: true });

productSchema.index({ name: 1 });
productSchema.index({ category: 1 });
productSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Product', productSchema);
