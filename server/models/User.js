const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  phone: { type: String, trim: true, default: '' },
  address: { type: String, trim: true, default: '' },
  role: { type: String, enum: ['admin', 'user', 'customer'], default: 'customer' },
  status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' },
  staffId: { type: String, unique: true, sparse: true, trim: true },
  dailyRate: { type: Number, default: 800, min: 0 },
  shiftHours: { type: Number, default: 9, min: 1 },
  salaryType: { type: String, enum: ['Monthly', 'Daily'], default: 'Daily' },
  monthlySalary: { type: Number, default: 0, min: 0 },
  workingDays: { type: Number, default: 26, min: 1 },
  overtimeRate: { type: Number, default: 0, min: 0 },
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
