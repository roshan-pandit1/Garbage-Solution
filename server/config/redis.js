const Redis = require('ioredis');

let client = null;

const getRedisUrl = () => {
  if (process.env.REDIS_URL) return process.env.REDIS_URL;
  if (process.env.NODE_ENV === 'test') return null;
  return 'redis://127.0.0.1:6379';
};

const isRedisReady = () => Boolean(client && client.status === 'ready');

const getRedisClient = () => (isRedisReady() ? client : null);

const initRedis = async () => {
  const url = getRedisUrl();
  if (!url) return null;
  if (isRedisReady()) return client;

  if (!client) {
    client = new Redis(url, {
      lazyConnect: true,
      connectTimeout: 2000,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      retryStrategy: (times) => {
        if (process.env.NODE_ENV === 'test' || times > 2) return null;
        return Math.min(times * 250, 1000);
      },
    });

    client.on('error', (err) => {
      if (process.env.NODE_ENV !== 'test') {
        console.warn('Redis unavailable (fallback mode):', err.message);
      }
    });
  }

  if (client.status === 'wait') {
    try {
      await client.connect();
      if (client.status !== 'ready') {
        await new Promise((resolve) => {
          const finish = () => {
            clearTimeout(timer);
            client.removeListener('ready', finish);
            client.removeListener('error', finish);
            client.removeListener('close', finish);
            resolve();
          };
          const timer = setTimeout(finish, 1000);
          client.once('ready', finish);
          client.once('error', finish);
          client.once('close', finish);
        });
      }
      if (isRedisReady()) {
        console.log('Connected to Redis');
      } else {
        client.disconnect();
        client = null;
        return null;
      }
    } catch (err) {
      if (process.env.NODE_ENV !== 'test') {
        console.warn('Redis connection skipped (fallback mode):', err.message);
      }
      client.disconnect();
      client = null;
      return null;
    }
  }

  return getRedisClient();
};

const getCache = async (key) => {
  if (!isRedisReady()) return null;
  try {
    const raw = await client.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const setCache = async (key, value, ttlSeconds = 60) => {
  if (!isRedisReady()) return false;
  try {
    await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    return true;
  } catch {
    return false;
  }
};

const invalidatePattern = async (pattern) => {
  if (!isRedisReady()) return 0;
  try {
    if (!pattern.includes('*')) {
      return await client.del(pattern);
    }
    let cursor = '0';
    let deleted = 0;
    do {
      const [nextCursor, keys] = await client.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
      cursor = nextCursor;
      if (keys.length > 0) {
        deleted += await client.del(...keys);
      }
    } while (cursor !== '0');
    return deleted;
  } catch {
    return 0;
  }
};

const closeRedis = async () => {
  if (!client) return;
  const active = client;
  client = null;
  try {
    if (active.status === 'ready' || active.status === 'connect') {
      await active.quit();
    } else {
      active.disconnect();
    }
  } catch {
    active.disconnect();
  }
};

module.exports = {
  initRedis,
  getRedisClient,
  isRedisReady,
  getCache,
  setCache,
  invalidatePattern,
  closeRedis,
};