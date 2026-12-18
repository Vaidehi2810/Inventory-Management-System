require('dotenv').config();
const bcrypt = require('bcryptjs');
const connectDB = require('./config/db');
const User = require('./models/User');

(async () => {
  await connectDB();
  await User.deleteMany({
    email: { $in: ['admin@test.com', 'user@test.com', 'customer@test.com', 'staff@test.com'] },
  });
  await User.create([
    { name: 'Admin', email: 'admin@test.com', phone: '9876543210', password: await bcrypt.hash('admin123', 10), role: 'admin' },
    { name: 'Employee Staff', email: 'user@test.com', phone: '9876543211', password: await bcrypt.hash('user123', 10), role: 'user' },
    { name: 'Demo Customer', email: 'customer@test.com', phone: '9876543212', address: '101 CG Road, Navrangpura, Ahmedabad', password: await bcrypt.hash('customer123', 10), role: 'customer' },
  ]);
  console.log('Seeded:');
  console.log('Admin: admin@test.com / admin123');
  console.log('User: user@test.com / user123');
  console.log('Customer: customer@test.com / customer123');
  process.exit();
})();
