const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  name: String,
  qty: Number,
  costPrice: Number,
  gstRate: Number,
  taxable: Number,
  gst: Number,
  total: Number,
}, { _id: false });

const purchaseSchema = new mongoose.Schema({
  purchaseNo: { type: String, unique: true },
  supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true },
  invoiceNo: String,
  date: { type: Date, default: Date.now },
  items: [itemSchema],
  subtotal: Number,
  gstTotal: Number,
  grandTotal: Number,
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

module.exports = mongoose.model('Purchase', purchaseSchema);