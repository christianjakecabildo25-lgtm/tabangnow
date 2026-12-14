// Creates the administrator account. Run with: npm run seed
require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('./models/User');

async function main() {
  const email = (process.env.ADMIN_EMAIL || '').toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env first');
  }
  await mongoose.connect(process.env.MONGO_URI);

  if (await User.findOne({ email })) {
    console.log(`Admin already exists: ${email}`);
  } else {
    await User.create({
      name: 'TabangNow Admin',
      email,
      role: 'admin',
      passwordHash: await bcrypt.hash(password, 12),
    });
    console.log(`Created admin: ${email}`);
  }
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});