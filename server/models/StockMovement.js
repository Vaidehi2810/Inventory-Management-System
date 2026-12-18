const mongoose = require('mongoose');

const movementSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  type: { type: String, enum: ['IN', 'OUT', 'ADJUST'], required: true },
  qty: { type: Number, required: true },
  balanceAfter: Number,
  refType: String,   // Purchase, Order, Adjustment
  refId: mongoose.Schema.Types.ObjectId,
  refNo: String,
  note: { type: String, default: '' },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

module.exports = mongoose.model('StockMovement', movementSchema);
