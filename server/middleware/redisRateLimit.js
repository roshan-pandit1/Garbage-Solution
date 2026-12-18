const rateLimit = require('express-rate-limit');
const { getRedisClient } = require('../config/redis');

const createRedisRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  max = 100,
  keyPrefix = 'cleanmap:rl:',
} = {}) => {
  const fallbackLimiter = rateLimit({ windowMs, max });

  return async (req, res, next) => {
    const redis = getRedisClient();
    if (!redis) {
      return fallbackLimiter(req, res, next);
    }

    const ip = req.ip || (req.connection && req.connection.remoteAddress) || 'unknown';
    const key = keyPrefix + ip;

    try {
      const count = await redis.incr(key);
      let ttlMs = await redis.pttl(key);

      if (count === 1 || ttlMs < 0) {
        await redis.pexpire(key, windowMs);
        ttlMs = windowMs;
      }

      res.setHeader('X-RateLimit-Limit', String(max));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(max - count, 0)));
      res.setHeader('X-RateLimit-Reset', String(Math.ceil((Date.now() + ttlMs) / 1000)));

      if (count > max) {
        return res.status(429).json({
          success: false,
          message: 'Too many requests, please try again later.',
        });
      }

      return next();
    } catch {
      return fallbackLimiter(req, res, next);
    }
  };
};

module.exports = { createRedisRateLimiter };