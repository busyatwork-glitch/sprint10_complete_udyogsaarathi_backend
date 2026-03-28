require('dotenv').config();
const mongoose = require('mongoose');
const jwt      = require('jsonwebtoken');
const User     = require('./src/models/User');

mongoose.connect(process.env.MONGODB_URI).then(async () => {
  let user = await User.findOne({ phone: '+919999999999' });
  if (!user) {
    user = await User.create({
      phone: '+919999999999',
      role: 'jobseeker',
      name: 'Test User'
    });
  }
  const token = jwt.sign(
    { userId: user._id, phone: user.phone, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
  console.log('\n✅ Test User ID:', user._id);
  console.log('\n✅ JWT Token:\n');
  console.log(token);
  console.log('\n📋 Copy the token above\n');
  mongoose.disconnect();
});