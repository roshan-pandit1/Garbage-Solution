const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../test/app');
const User = require('../models/User');
const Report = require('../models/Report');
const { initRedis, isRedisReady, invalidatePattern, closeRedis } = require('../config/redis');
const { createRedisRateLimiter } = require('../middleware/redisRateLimit');

describe('Redis Cache, Leaderboard, Logout Revocation & Rate Limiting', () => {
  let token;
  let logoutToken;

  const clearRedisKeys = async () => {
    await Promise.all([
      invalidatePattern('cleanmap:reports:*'),
      invalidatePattern('cleanmap:stats'),
      invalidatePattern('cleanmap:leaderboard'),
      invalidatePattern('cleanmap:revoked:*'),
      invalidatePattern('cleanmap:rl_test:*'),
    ]);
  };

  beforeAll(async () => {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/cleanmap_test', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    await initRedis();

    await Report.deleteMany({});
    await User.deleteMany({});
    await clearRedisKeys();

    const lowRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Starter Citizen', email: 'starter@example.com', password: 'password123' })
      .expect(201);
    token = lowRes.body.token;
    await User.updateOne({ email: 'starter@example.com' }, { ecoPoints: 5 });

    await User.create({
      name: 'Top Citizen',
      email: 'top@example.com',
      password: 'password123',
      ecoPoints: 40,
    });

    const logoutRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'starter@example.com', password: 'password123' })
      .expect(200);
    logoutToken = logoutRes.body.token;
  });

  afterAll(async () => {
    await clearRedisKeys();
    await Report.deleteMany({});
    await User.deleteMany({});
    await closeRedis();
    await mongoose.connection.close();
  });

  it('returns sorted leaderboard without exposing email or password', async () => {
    const first = await request(app)
      .get('/api/reports/leaderboard')
      .set('Authorization', 'Bearer ' + token)
      .expect(200);

    expect(first.body.success).toBe(true);
    expect(first.body.data).toHaveLength(2);
    expect(first.body.data[0].name).toBe('Top Citizen');
    expect(first.body.data[0].ecoPoints).toBe(40);
    expect(first.body.data[1].ecoPoints).toBe(5);
    expect(first.body.data[0]).not.toHaveProperty('email');
    expect(first.body.data[0]).not.toHaveProperty('password');

    const second = await request(app)
      .get('/api/reports/leaderboard')
      .set('Authorization', 'Bearer ' + token)
      .expect(200);

    if (isRedisReady()) {
      expect(first.headers['x-cache']).toBe('MISS');
      expect(second.headers['x-cache']).toBe('HIT');
    } else {
      expect(first.headers['x-cache']).toBe('BYPASS');
      expect(second.headers['x-cache']).toBe('BYPASS');
    }
  });

  it('caches /api/reports with query-order-independent keys and invalidates on write', async () => {
    const stats1 = await request(app)
      .get('/api/reports/stats')
      .set('Authorization', 'Bearer ' + token)
      .expect(200);
    expect(stats1.body.data.total).toBe(0);

    const stats2 = await request(app)
      .get('/api/reports/stats')
      .set('Authorization', 'Bearer ' + token)
      .expect(200);

    const list1 = await request(app)
      .get('/api/reports?page=1&limit=5')
      .set('Authorization', 'Bearer ' + token)
      .expect(200);
    const list2 = await request(app)
      .get('/api/reports?limit=5&page=1')
      .set('Authorization', 'Bearer ' + token)
      .expect(200);

    if (isRedisReady()) {
      expect(stats1.headers['x-cache']).toBe('MISS');
      expect(stats2.headers['x-cache']).toBe('HIT');
      expect(list1.headers['x-cache']).toBe('MISS');
      expect(list2.headers['x-cache']).toBe('HIT');
    } else {
      expect(stats1.headers['x-cache']).toBe('BYPASS');
      expect(list1.headers['x-cache']).toBe('BYPASS');
    }

    await request(app)
      .post('/api/reports')
      .set('Authorization', 'Bearer ' + token)
      .send({
        garbageType: 'plastic',
        description: 'Invalidates Redis cache',
        priority: 'medium',
        location: { coordinates: [77.21, 28.61] },
      })
      .expect(201);

    const statsAfter = await request(app)
      .get('/api/reports/stats')
      .set('Authorization', 'Bearer ' + token)
      .expect(200);
    expect(statsAfter.body.data.total).toBe(1);

    if (isRedisReady()) {
      expect(statsAfter.headers['x-cache']).toBe('MISS');
    } else {
      expect(statsAfter.headers['x-cache']).toBe('BYPASS');
    }
  });

  it('revokes JWT on POST /api/auth/logout when Redis is live (graceful fallback otherwise)', async () => {
    const out = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', 'Bearer ' + logoutToken)
      .expect(200);

    expect(out.body.success).toBe(true);
    expect(out.body.revoked).toBe(isRedisReady());

    const afterLogout = await request(app)
      .get('/api/auth/profile')
      .set('Authorization', 'Bearer ' + logoutToken);

    if (isRedisReady()) {
      expect(afterLogout.status).toBe(401);
      expect(afterLogout.body.message).toMatch(/revoked/i);
    } else {
      expect(afterLogout.status).toBe(200);
    }
  });

  it('enforces Redis fixed-window rate limits (or delegates cleanly when offline)', async () => {
    const limiter = createRedisRateLimiter({
      windowMs: 60000,
      max: 2,
      keyPrefix: 'cleanmap:rl_test:',
    });

    const invoke = () =>
      new Promise((resolve) => {
        const headers = {};
        let statusCode = 200;
        const req = { ip: '127.0.0.9', headers: {} };
        const res = {
          setHeader: (k, v) => {
            headers[k.toLowerCase()] = v;
          },
          getHeader: (k) => headers[k.toLowerCase()],
          status: (code) => {
            statusCode = code;
            return res;
          },
          json: (body) => resolve({ statusCode, body, headers, calledNext: false }),
          send: (body) => resolve({ statusCode, body, headers, calledNext: false }),
        };
        limiter(req, res, () => resolve({ statusCode, headers, calledNext: true }));
      });

    const r1 = await invoke();
    const r2 = await invoke();
    const r3 = await invoke();

    expect(r1.calledNext).toBe(true);
    expect(r2.calledNext).toBe(true);
    expect(r3.calledNext).toBe(false);
    expect(r3.statusCode).toBe(429);
    if (isRedisReady()) {
      expect(r1.headers['x-ratelimit-remaining']).toBe('1');
      expect(r2.headers['x-ratelimit-remaining']).toBe('0');
    }
  });

  it('exposes redis status on health endpoint', async () => {
    const res = await request(app).get('/').expect(200);
    expect(res.body.redis).toBe(isRedisReady() ? 'connected' : 'disabled_or_offline');
  });
});