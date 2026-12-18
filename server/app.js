const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const authRoutes = require('./routes/auth');
const reportRoutes = require('./routes/reports');
const adminRoutes = require('./routes/admin');
const { isRedisReady } = require('./config/redis');
const { createRedisRateLimiter } = require('./middleware/redisRateLimit');

const app = express();

// Security & CORS (cross-origin resource policy allows Vite on :5173 to render /uploads images)
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);

if (process.env.NODE_ENV !== 'test') {
  app.use(
    createRedisRateLimiter({
      windowMs: 15 * 60 * 1000,
      max: 100,
    })
  );
}

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/', (req, res) => {
  res.json({
    message: 'CleanMap API is running',
    version: '1.0.0',
    redis: isRedisReady() ? 'connected' : 'disabled_or_offline',
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/admin', adminRoutes);

app.use((err, req, res, next) => {
  if (err && (err.name === 'MulterError' || /only image files/i.test(err.message))) {
    return res.status(400).json({ success: false, message: err.message });
  }
  console.error(err.stack || err);
  return res.status(500).json({
    success: false,
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong!',
  });
});

app.use('*', (req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

module.exports = app;