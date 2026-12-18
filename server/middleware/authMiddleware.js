const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { getRedisClient } = require('../config/redis');

const revokeTokenKey = (token) =>
  'cleanmap:revoked:' + crypto.createHash('sha256').update(token).digest('hex');

const auth = async (req, res, next) => {
  try {
    const authHeader = req.header('Authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!token) {
      return res.status(401).json({ message: 'Access denied. No token provided.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const redis = getRedisClient();
    if (redis) {
      try {
        const isRevoked = await redis.get(revokeTokenKey(token));
        if (isRevoked) {
          return res.status(401).json({
            success: false,
            message: 'Token has been revoked.',
          });
        }
      } catch {
        // Fail open on transient Redis error so authentication stays available
      }
    }

    const user = await User.findById(decoded.userId).select('-password');
    if (!user || user.isActive === false) {
      return res.status(401).json({ message: 'Invalid token.' });
    }

    req.user = user;
    req.token = token;
    next();
  } catch (error) {
    res.status(401).json({ message: 'Invalid token.' });
  }
};

// Role-based authorization middleware
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied. Insufficient permissions.' });
    }
    next();
  };
};

module.exports = { auth, authorize, revokeTokenKey };