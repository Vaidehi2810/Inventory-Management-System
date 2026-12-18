const router = require('express').Router();
const Supplier = require('../models/Supplier');
const { protect, allowRoles } = require('../middleware/auth');

router.use(protect);

router.get('/', allowRoles('admin', 'user'), async (req, res) => {
  res.json(await Supplier.find().sort('-createdAt'));
});

router.post('/', allowRoles('admin'), async (req, res) => {
  try {
    res.status(201).json(await Supplier.create(req.body));
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
});

router.put('/:id', allowRoles('admin'), async (req, res) => {
  try {
    res.json(await Supplier.findByIdAndUpdate(req.params.id, req.body, { new: true }));
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
});

router.delete('/:id', allowRoles('admin'), async (req, res) => {
  await Supplier.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
});

module.exports = router;