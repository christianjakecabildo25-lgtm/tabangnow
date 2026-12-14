// Temporary helper: loads all models and creates their collections in MongoDB.
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Organization = require('./models/Organization');
const Need = require('./models/Need');
const Pledge = require('./models/Pledge');
const AuditLog = require('./models/AuditLog');

async function main() {
  await mongoose.connect(process.env.MONGO_URI);
  await Promise.all([User, Organization, Need, Pledge, AuditLog].map((m) => m.init()));
  const cols = await mongoose.connection.db.listCollections().toArray();
  console.log('Database:', mongoose.connection.name);
  console.log('Collections:', cols.map((c) => c.name).sort().join(', '));
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('Check failed:', err.message);
  process.exit(1);
});