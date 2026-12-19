const mongoose = require('mongoose');

const payrollSchema = new mongoose.Schema({
  staff: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  month: { type: String, required: true }, // YYYY-MM
  workingDays: { type: Number, default: 26 },
  presentDays: { type: Number, default: 0 },
  paidLeaveDays: { type: Number, default: 0 },
  unpaidLeaveDays: { type: Number, default: 0 },
  overtimeHours: { type: Number, default: 0 },
  basicSalary: { type: Number, default: 0 },
  deductions: { type: Number, default: 0 },
  overtimePay: { type: Number, default: 0 },
  netPay: { type: Number, default: 0 },
  status: { type: String, enum: ['Draft', 'Pending Payment', 'Paid'], default: 'Draft' },
  payment: {
    date: Date,
    amount: Number,
    mode: String,
    reference: String,
  },
}, { timestamps: true });

payrollSchema.index({ staff: 1, month: 1 }, { unique: true });

module.exports = mongoose.model('Payroll', payrollSchema);
