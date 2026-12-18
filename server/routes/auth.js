const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

const makeToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });

const sanitizeUser = (user) => ({
  id: user._id,
  _id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone || '',
  address: user.address || '',
  staffId: user.staffId || '',
  dailyRate: user.dailyRate,
  shiftHours: user.shiftHours,
  role: user.role,
  status: user.status || 'Active',
  createdAt: user.createdAt,
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9]{10,15}$/;

// Public registration always creates a customer
router.post('/register', async (req, res) => {
  try {
    const name = req.body.name?.trim();
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;
    const rawPhone = (req.body.phone ?? req.body.mobile ?? '').toString().trim();
    const phoneDigits = rawPhone.replace(/[\s\-+()]/g, '');

    if (!name || !email || !password || !rawPhone) {
      return res.status(400).json({ message: 'Name, email, password, and mobile number are required' });
    }
    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address' });
    }
    if (!PHONE_RE.test(phoneDigits)) {
      return res.status(400).json({ message: 'Please enter a valid 10 to 15 digit mobile number' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    if (await User.findOne({ email })) {
      return res.status(400).json({ message: 'Email is already registered' });
    }

    const user = await User.create({
      name,
      email,
      phone: rawPhone,
      address: req.body.address?.trim() || '',
      password: await bcrypt.hash(password, 10),
      role: 'customer',
    });

    res.status(201).json({
      token: makeToken(user),
      user: sanitizeUser(user),
    });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const { password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(400).json({ message: 'Invalid email or password' });
    }
    if (user.status === 'Inactive') {
      return res.status(403).json({ message: 'Your account is inactive. Please contact admin.' });
    }

    res.json({
      token: makeToken(user),
      user: sanitizeUser(user),
    });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

router.get('/me', protect, (req, res) => res.json(sanitizeUser(req.user)));

router.put('/profile', protect, async (req, res) => {
  try {
    const updates = {};
    if (req.body.name?.trim()) updates.name = req.body.name.trim();
    if (req.body.phone !== undefined) {
      const rawPhone = String(req.body.phone).trim();
      const digits = rawPhone.replace(/[\s\-+()]/g, '');
      if (rawPhone && !PHONE_RE.test(digits)) {
        return res.status(400).json({ message: 'Please enter a valid 10 to 15 digit mobile number' });
      }
      updates.phone = rawPhone;
    }
    if (req.body.address !== undefined) updates.address = String(req.body.address).trim();

    const updated = await User.findByIdAndUpdate(req.user._id, updates, { new: true }).select('-password');
    res.json(sanitizeUser(updated));
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

module.exports = router;
