const { isRedisReady, getCache, setCache } = require('../config/redis');

const cacheResponse = (keyBuilder, ttlSeconds = 60) => async (req, res, next) => {
  if (!isRedisReady()) {
    res.setHeader('X-Cache', 'BYPASS');
    return next();
  }

  const key = typeof keyBuilder === 'function' ? keyBuilder(req) : keyBuilder;
  const cached = await getCache(key);
  if (cached !== null) {
    res.setHeader('X-Cache', 'HIT');
    return res.status(200).json(cached);
  }

  res.setHeader('X-Cache', 'MISS');
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode === 200) {
      setCache(key, body, ttlSeconds).then(() => {
        if (!res.headersSent) originalJson(body);
      });
      return res;
    }
    return originalJson(body);
  };

  return next();
};

const buildReportsCacheKey = (req) => {
  const sorted = Object.keys(req.query || {})
    .sort()
    .map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(String(req.query[k])))
    .join('&');
  return 'cleanmap:reports:' + (sorted || 'default');
};

module.exports = { cacheResponse, buildReportsCacheKey };