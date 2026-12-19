const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
  staff: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: String, required: true }, // YYYY-MM-DD
  punchIn: { type: Date },
  punchOut: { type: Date },
  workedHours: { type: Number, default: 0, min: 0 },
  shiftHours: { type: Number, default: 9, min: 1 },
  payStatus: {
    type: String,
    enum: ['Full Day', 'Half Day', 'Absent', 'Pending', 'Leave', 'Paid Leave'],
    default: 'Pending',
  },
  payMultiplier: { type: Number, default: 0, min: 0, max: 1 },
  dailyRate: { type: Number, default: 800, min: 0 },
  payableAmount: { type: Number, default: 0, min: 0 },
  leaveType: { type: String, enum: ['Paid', 'Unpaid', null], default: null },
  leaveStatus: { type: String, enum: ['None', 'Pending', 'Approved', 'Rejected'], default: 'None' },
  leaveReviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  leaveReviewedAt: { type: Date },
  approved: { type: Boolean, default: false },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  correctionRequest: {
    status: { type: String, enum: ['None', 'Pending', 'Approved', 'Rejected'], default: 'None' },
    punchIn: { type: Date },
    punchOut: { type: Date },
    reason: { type: String, trim: true, default: '' },
    requestedAt: { type: Date },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
  },
  note: { type: String, trim: true, default: '' },
}, { timestamps: true });

attendanceSchema.index({ staff: 1, date: 1 }, { unique: true });
attendanceSchema.index({ date: -1, payStatus: 1 });
attendanceSchema.index({ staff: 1, leaveStatus: 1 });

module.exports = mongoose.model('Attendance', attendanceSchema);
