const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  name: { type: String, required: true },
  sku: { type: String, default: '' },
  barcode: { type: String, default: '' },
  hsn: { type: String, default: '' },
  gstRate: { type: Number, default: 18 },
  quantity: { type: Number, required: true, min: 1 },
  price: { type: Number, required: true, min: 0 },
}, { _id: false });

const deliveryBoySchema = new mongoose.Schema({
  name: { type: String, trim: true, default: '' },
  phone: { type: String, trim: true, default: '' },
  vehicleNo: { type: String, trim: true, default: '' },
}, { _id: false });

const shippingAddressSchema = new mongoose.Schema({
  address: { type: String, trim: true, default: '' },
  city: { type: String, trim: true, default: '' },
  pincode: { type: String, trim: true, default: '' },
  phone: { type: String, trim: true, default: '' },
  lat: { type: Number },
  lng: { type: Number },
}, { _id: false });

const statusHistorySchema = new mongoose.Schema({
  status: { type: String, required: true },
  note: { type: String, default: '' },
  updatedByName: { type: String, default: 'System' },
  timestamp: { type: Date, default: Date.now },
}, { _id: false });

const ratingSchema = new mongoose.Schema({
  stars: { type: Number, min: 1, max: 5 },
  comment: { type: String, trim: true, default: '' },
  ratedAt: { type: Date },
}, { _id: false });

const returnInfoSchema = new mongoose.Schema({
  status: { type: String, enum: ['None', 'Requested', 'Returned'], default: 'None' },
  reason: { type: String, trim: true, default: '' },
  requestedAt: { type: Date },
  processedAt: { type: Date },
}, { _id: false });

const orderSchema = new mongoose.Schema({
  orderNo: { type: String, required: true, unique: true },
  invoiceNo: { type: String, default: '' },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  items: { type: [orderItemSchema], required: true },
  subtotal: { type: Number, required: true, min: 0 },
  status: {
    type: String,
    enum: ['Placed', 'Processing', 'Dispatched', 'Delivered', 'Cancelled'],
    default: 'Placed',
  },
  stockProcessed: { type: Boolean, default: false },
  dispatchNo: { type: String, default: '' },
  dispatchedAt: { type: Date },
  deliveredAt: { type: Date },
  deliveryBoy: { type: deliveryBoySchema, default: () => ({}) },
  shippingAddress: { type: shippingAddressSchema, default: () => ({}) },
  statusHistory: { type: [statusHistorySchema], default: [] },
  rating: { type: ratingSchema, default: undefined },
  returnInfo: { type: returnInfoSchema, default: () => ({ status: 'None', reason: '' }) },
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);
