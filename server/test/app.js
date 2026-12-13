const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();
process.env.JWT_SECRET = process.env.JWT_SECRET || 'cleanmap_test_secret_key';

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const authRoutes = require('../routes/auth');
const reportRoutes = require('../routes/reports');

app.use('/api/auth', authRoutes);
app.use('/api/reports', reportRoutes);

app.get('/', (req, res) => {
  res.json({ message: 'Garbage Collection API is running' });
});

app.use((err, req, res, next) => {
  if (err && (err.name === 'MulterError' || /only image files/i.test(err.message))) {
    return res.status(400).json({ success: false, message: err.message });
  }
  return res.status(500).json({ success: false, message: err.message || 'Server error' });
});

module.exports = app;