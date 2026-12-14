require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const { sanitize, notFound, errorHandler } = require('./middleware/common');


const app = express();
const PORT = process.env.PORT || 5000;
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '100kb' }));
app.use(sanitize);

// A simple route to check that the server is alive
app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use('/api/v1/auth', require('./routes/auth'));
app.use('/api/v1/organizations', require('./routes/organizations'));
app.use('/api/v1/needs', require('./routes/needs'));
app.use('/api/v1', require('./routes/pledges'));
app.use('/api/v1/audit', require('./routes/audit'));
app.use('/api/v1/notifications', require('./routes/notifications'));
app.use('/api/v1/dashboard', require('./routes/dashboard'));
app.use('/api/v1/admin', require('./routes/admin'));

// These two must stay last
app.use(notFound);
app.use(errorHandler);

const missing = ['MONGO_URI', 'JWT_SECRET'].filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Missing in .env: ${missing.join(', ')}`);
  process.exit(1);
}

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log('MongoDB connected');
    app.listen(PORT, () => console.log(`API listening on port ${PORT}`));
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });