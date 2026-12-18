const router = require('express').Router();
const Attendance = require('../models/Attendance');
const User = require('../models/User');
const { protect, allowRoles } = require('../middleware/auth');

router.use(protect);

function validateStaffIdentifier(req) {
  const supplied = String(req.body.staffIdentifier || '').trim().toLowerCase();
  if (!supplied) return true;
  const allowed = [req.user.email, req.user.staffId, String(req.user._id)]
    .filter(Boolean)
    .map((value) => String(value).trim().toLowerCase());
  return allowed.includes(supplied);
}

const todayStr = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

function multiplierForStatus(status) {
  if (status === 'Full Day') return 1;
  if (status === 'Half Day') return 0.5;
  if (status === 'Paid Leave') return 1;
  return 0;
}

function computeAttendanceMetrics({ punchIn, punchOut, shiftHours = 9, dailyRate = 800, overridePayStatus }) {
  let workedHours = 0;
  if (punchIn && punchOut) {
    const diffMs = new Date(punchOut).getTime() - new Date(punchIn).getTime();
    workedHours = Math.max(0, Math.round((diffMs / 3600000) * 100) / 100);
  }

  let payStatus = overridePayStatus;
  if (!payStatus) {
    if (!punchIn) payStatus = 'Absent';
    else if (!punchOut) payStatus = 'Pending';
    else if (workedHours >= shiftHours) payStatus = 'Full Day';
    else if (workedHours >= shiftHours / 2) payStatus = 'Half Day';
    else payStatus = 'Absent';
  }

  const payMultiplier = multiplierForStatus(payStatus);
  const payableAmount = Math.round(Number(dailyRate || 0) * payMultiplier * 100) / 100;

  return { workedHours, payStatus, payMultiplier, payableAmount };
}

// Staff / Employee self-service: view own logs + punch-in / punch-out
router.get('/mine', allowRoles('user', 'admin'), async (req, res) => {
  const records = await Attendance.find({ staff: req.user._id }).sort('-date');
  const today = todayStr();
  const todayRecord = records.find((r) => r.date === today) || null;
  res.json({
    today,
    todayRecord,
    shiftHours: req.user.shiftHours || 9,
    dailyRate: req.user.dailyRate || 800,
    records,
  });
});

router.post('/punch-in', allowRoles('user', 'admin'), async (req, res) => {
  try {
    if (!validateStaffIdentifier(req)) {
      return res.status(403).json({ message: 'Staff ID/card does not match the signed-in account.' });
    }
    const date = todayStr();
    const existing = await Attendance.findOne({ staff: req.user._id, date });
    if (existing?.punchIn) {
      return res.status(400).json({ message: 'You have already punched in today.' });
    }

    const now = new Date();
    const shiftHours = req.user.shiftHours || 9;
    const dailyRate = req.user.dailyRate || 800;

    const record = existing
      ? await Attendance.findByIdAndUpdate(
          existing._id,
          { punchIn: now, payStatus: 'Pending', shiftHours, dailyRate },
          { new: true },
        )
      : await Attendance.create({
          staff: req.user._id,
          date,
          punchIn: now,
          shiftHours,
          dailyRate,
          payStatus: 'Pending',
        });

    res.status(201).json(record);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/punch-out', allowRoles('user', 'admin'), async (req, res) => {
  try {
    if (!validateStaffIdentifier(req)) {
      return res.status(403).json({ message: 'Staff ID/card does not match the signed-in account.' });
    }
    const date = todayStr();
    const record = await Attendance.findOne({ staff: req.user._id, date });
    if (!record || !record.punchIn) {
      return res.status(400).json({ message: 'Please punch in first before punching out.' });
    }
    if (record.punchOut) {
      return res.status(400).json({ message: 'You have already punched out today.' });
    }

    const now = new Date();
    const shiftHours = record.shiftHours || req.user.shiftHours || 9;
    const dailyRate = record.dailyRate ?? req.user.dailyRate ?? 800;
    const metrics = computeAttendanceMetrics({
      punchIn: record.punchIn,
      punchOut: now,
      shiftHours,
      dailyRate,
    });

    record.punchOut = now;
    record.workedHours = metrics.workedHours;
    record.payStatus = metrics.payStatus;
    record.payMultiplier = metrics.payMultiplier;
    record.payableAmount = metrics.payableAmount;
    await record.save();

    res.json(record);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/leave-request', allowRoles('user'), async (req, res) => {
  try {
    const date = String(req.body.date || '').trim();
    const leaveType = req.body.leaveType === 'Paid' ? 'Paid' : req.body.leaveType === 'Unpaid' ? 'Unpaid' : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !leaveType) {
      return res.status(400).json({ message: 'Date and leave type are required.' });
    }
    const existing = await Attendance.findOne({ staff: req.user._id, date });
    if (existing?.punchIn || existing?.punchOut) {
      return res.status(400).json({ message: 'Cannot request leave for a date with attendance punches.' });
    }
    if (existing?.leaveStatus === 'Pending') {
      return res.status(400).json({ message: 'A leave request is already pending for this date.' });
    }
    const record = await Attendance.findOneAndUpdate(
      { staff: req.user._id, date },
      {
        staff: req.user._id,
        date,
        leaveType,
        leaveStatus: 'Pending',
        payStatus: 'Pending',
        payableAmount: 0,
        note: String(req.body.note || '').trim(),
        shiftHours: req.user.shiftHours || 9,
        dailyRate: req.user.dailyRate || 800,
      },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );
    res.status(201).json(record);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Admin-only attendance & payroll management
router.get('/', allowRoles('admin'), async (req, res) => {
  const filter = {};
  if (req.query.date) filter.date = req.query.date;
  if (req.query.month) filter.date = { $regex: `^${req.query.month}` };
  if (req.query.staff) filter.staff = req.query.staff;

  const [records, staff] = await Promise.all([
    Attendance.find(filter)
      .populate('staff', 'name email phone dailyRate shiftHours')
      .populate('approvedBy', 'name')
      .sort('-date -createdAt'),
    User.find({ role: 'user' }).select('-password').sort('name'),
  ]);

  res.json({ records, staff });
});

router.patch('/leave/:id/status', allowRoles('admin'), async (req, res) => {
  try {
    const status = req.body.status;
    if (!['Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ message: 'Invalid leave status.' });
    }
    const record = await Attendance.findById(req.params.id);
    if (!record) return res.status(404).json({ message: 'Leave request not found.' });
    if (record.leaveStatus !== 'Pending') {
      return res.status(400).json({ message: 'Only pending leave requests can be reviewed.' });
    }
    record.leaveStatus = status;
    record.leaveReviewedBy = req.user._id;
    record.leaveReviewedAt = new Date();
    if (status === 'Approved') {
      record.payStatus = record.leaveType === 'Paid' ? 'Paid Leave' : 'Leave';
      record.payMultiplier = record.leaveType === 'Paid' ? 1 : 0;
      record.payableAmount = record.leaveType === 'Paid'
        ? Math.round(Number(record.dailyRate || 800) * 100) / 100
        : 0;
    } else {
      record.payStatus = 'Pending';
      record.payMultiplier = 0;
      record.payableAmount = 0;
    }
    await record.save();
    res.json(await Attendance.findById(record._id).populate('staff', 'name email phone dailyRate shiftHours').populate('leaveReviewedBy', 'name'));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/leave', allowRoles('admin'), async (req, res) => {
  try {
    const { staff, date, payStatus, note } = req.body;
    if (!staff || !date || !['Leave', 'Paid Leave'].includes(payStatus)) {
      return res.status(400).json({ message: 'Staff, date and a valid leave type are required' });
    }
    const staffDoc = await User.findById(staff);
    if (!staffDoc) return res.status(404).json({ message: 'Staff member not found' });
    const dailyRate = Number(staffDoc.dailyRate || 800);
    const multiplier = payStatus === 'Paid Leave' ? 1 : 0;
    const record = await Attendance.findOneAndUpdate(
      { staff, date },
      {
        staff,
        date,
        dailyRate,
        shiftHours: staffDoc.shiftHours || 9,
        workedHours: 0,
        punchIn: undefined,
        punchOut: undefined,
        payStatus,
        payMultiplier: multiplier,
        payableAmount: Math.round(dailyRate * multiplier * 100) / 100,
        note: (note || '').trim(),
        approved: false,
        approvedBy: undefined,
      },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    ).populate('staff', 'name email phone dailyRate shiftHours');
    res.status(201).json(record);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/admin', allowRoles('admin'), async (req, res) => {
  try {
    const { staff, date, punchIn, punchOut, payStatus, dailyRate, approved, note } = req.body;
    if (!staff || !date) {
      return res.status(400).json({ message: 'Staff member and date are required' });
    }

    const staffDoc = await User.findById(staff);
    if (!staffDoc) return res.status(404).json({ message: 'Staff member not found' });

    const shiftHours = Number(req.body.shiftHours || staffDoc.shiftHours || 9);
    const rate = Number(dailyRate ?? staffDoc.dailyRate ?? 800);
    const inDate = punchIn ? new Date(punchIn) : undefined;
    const outDate = punchOut ? new Date(punchOut) : undefined;

    if (inDate && outDate && outDate < inDate) {
      return res.status(400).json({ message: 'Punch-out time cannot be earlier than punch-in time' });
    }

    const metrics = computeAttendanceMetrics({
      punchIn: inDate,
      punchOut: outDate,
      shiftHours,
      dailyRate: rate,
      overridePayStatus: ['Full Day', 'Half Day', 'Absent', 'Pending', 'Leave', 'Paid Leave'].includes(payStatus)
        ? payStatus
        : undefined,
    });

    const record = await Attendance.findOneAndUpdate(
      { staff, date },
      {
        staff,
        date,
        punchIn: inDate,
        punchOut: outDate,
        shiftHours,
        dailyRate: rate,
        workedHours: metrics.workedHours,
        payStatus: metrics.payStatus,
        payMultiplier: metrics.payMultiplier,
        payableAmount: metrics.payableAmount,
        approved: Boolean(approved),
        approvedBy: approved ? req.user._id : undefined,
        note: (note || '').trim(),
      },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    )
      .populate('staff', 'name email phone dailyRate shiftHours')
      .populate('approvedBy', 'name');

    res.status(201).json(record);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.patch('/:id', allowRoles('admin'), async (req, res) => {
  try {
    const existing = await Attendance.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Attendance record not found' });

    const inDate = req.body.punchIn !== undefined ? (req.body.punchIn ? new Date(req.body.punchIn) : null) : existing.punchIn;
    const outDate = req.body.punchOut !== undefined ? (req.body.punchOut ? new Date(req.body.punchOut) : null) : existing.punchOut;

    if (inDate && outDate && outDate < inDate) {
      return res.status(400).json({ message: 'Punch-out time cannot be earlier than punch-in time' });
    }

    const shiftHours = Number(req.body.shiftHours ?? existing.shiftHours ?? 9);
    const rate = Number(req.body.dailyRate ?? existing.dailyRate ?? 800);
    const overridePayStatus = ['Full Day', 'Half Day', 'Absent', 'Pending', 'Leave', 'Paid Leave'].includes(req.body.payStatus)
      ? req.body.payStatus
      : undefined;

    const metrics = computeAttendanceMetrics({
      punchIn: inDate,
      punchOut: outDate,
      shiftHours,
      dailyRate: rate,
      overridePayStatus,
    });

    existing.punchIn = inDate;
    existing.punchOut = outDate;
    existing.shiftHours = shiftHours;
    existing.dailyRate = rate;
    existing.workedHours = metrics.workedHours;
    existing.payStatus = metrics.payStatus;
    existing.payMultiplier = metrics.payMultiplier;
    existing.payableAmount = metrics.payableAmount;
    if (req.body.approved !== undefined) {
      existing.approved = Boolean(req.body.approved);
      existing.approvedBy = existing.approved ? req.user._id : undefined;
    }
    if (req.body.note !== undefined) existing.note = String(req.body.note).trim();

    await existing.save();
    const populated = await Attendance.findById(existing._id)
      .populate('staff', 'name email phone dailyRate shiftHours')
      .populate('approvedBy', 'name');
    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.delete('/:id', allowRoles('admin'), async (req, res) => {
  await Attendance.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
});

router.patch('/staff/:userId/rate', allowRoles('admin'), async (req, res) => {
  try {
    const dailyRate = Number(req.body.dailyRate);
    const shiftHours = Number(req.body.shiftHours || 9);
    if (Number.isNaN(dailyRate) || dailyRate < 0) {
      return res.status(400).json({ message: 'Valid daily rate is required' });
    }
    if (Number.isNaN(shiftHours) || shiftHours < 1) {
      return res.status(400).json({ message: 'Shift hours must be at least 1' });
    }
    const updated = await User.findByIdAndUpdate(
      req.params.userId,
      { dailyRate, shiftHours },
      { new: true },
    ).select('-password');
    if (!updated) return res.status(404).json({ message: 'Staff member not found' });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
