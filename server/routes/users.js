const router = require('express').Router();
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { protect, allowRoles } = require('../middleware/auth');

router.use(protect, allowRoles('admin'));

router.get('/', async (req, res) => {
  const filter = req.query.role ? { role: req.query.role } : {};
  const users = await User.find(filter).select('-password').sort('-createdAt');
  res.json(users);
});

router.post('/', async (req, res) => {
  try {
    const name = req.body.name?.trim();
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password || 'staff123';
    const role = ['admin', 'user', 'customer'].includes(req.body.role) ? req.body.role : 'user';
    const phone = (req.body.phone || '').trim();
    const status = ['Active', 'Inactive'].includes(req.body.status) ? req.body.status : 'Active';
    const staffId = (req.body.staffId || '').trim();

    if (!name || !email) {
      return res.status(400).json({ message: 'Name and email are required' });
    }
    if (await User.findOne({ email })) {
      return res.status(400).json({ message: 'Email is already in use' });
    }

    const user = await User.create({
      name,
      email,
      phone,
      address: req.body.address?.trim() || '',
      role,
      status,
      ...(staffId ? { staffId } : {}),
      password: await bcrypt.hash(password, 10),
    });

    const clean = user.toObject();
    delete clean.password;
    res.status(201).json(clean);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const updates = {};
    if (req.body.name !== undefined) updates.name = req.body.name.trim();
    if (req.body.phone !== undefined) updates.phone = req.body.phone.trim();
    if (req.body.address !== undefined) updates.address = req.body.address.trim();
    if (['admin', 'user', 'customer'].includes(req.body.role)) updates.role = req.body.role;
    if (['Active', 'Inactive'].includes(req.body.status)) updates.status = req.body.status;
    if (req.body.staffId !== undefined) updates.staffId = req.body.staffId.trim() || undefined;

    const updated = await User.findByIdAndUpdate(req.params.id, updates, { new: true }).select('-password');
    if (!updated) return res.status(404).json({ message: 'User not found' });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.delete('/:id', async (req, res) => {
  if (String(req.user._id) === req.params.id) {
    return res.status(400).json({ message: 'You cannot delete your own account' });
  }
  await User.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
});

module.exports = router;
