const path = require('path');
const fs = require('fs/promises');
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../test/app');
const User = require('../models/User');
const Report = require('../models/Report');
const { UPLOAD_DIR } = require('../middleware/upload');
const { initRedis, isRedisReady, invalidatePattern, closeRedis } = require('../config/redis');

const PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

describe('Admin Portal API (Users, Before/After Cleanup, CSV Export)', () => {
  let adminToken;
  let adminId;
  let citizenToken;
  let citizenId;
  let reportId;
  let beforeFilename;
  let afterFilename;

  const clearRedisKeys = async () => {
    await Promise.all([
      invalidatePattern('cleanmap:reports:*'),
      invalidatePattern('cleanmap:stats'),
      invalidatePattern('cleanmap:leaderboard'),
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

    const citizenRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Citizen Sam', email: 'sam@example.com', password: 'password123' })
      .expect(201);
    citizenToken = citizenRes.body.token;
    citizenId = citizenRes.body.user.id;

    const adminUser = await User.create({
      name: 'Portal Admin',
      email: 'portaladmin@example.com',
      password: 'password123',
      role: 'admin',
    });
    adminId = adminUser._id.toString();

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'portaladmin@example.com', password: 'password123' })
      .expect(200);
    adminToken = adminLogin.body.token;

    const repRes = await request(app)
      .post('/api/reports')
      .set('Authorization', 'Bearer ' + adminToken)
      .field('garbageType', 'organic')
      .field('description', 'Market lane pile, "urgent"')
      .field('priority', 'high')
      .field('location', JSON.stringify({ coordinates: [-74.006, 40.7128], address: '=FORMULA' }))
      .attach('image', PNG_BUFFER, { filename: 'before.png', contentType: 'image/png' })
      .expect(201);

    reportId = repRes.body.data._id;
    beforeFilename = repRes.body.data.images[0].publicId;
  });

  afterAll(async () => {
    for (const file of [beforeFilename, afterFilename]) {
      if (file) await fs.unlink(path.join(UPLOAD_DIR, file)).catch(() => {});
    }
    await clearRedisKeys();
    await Report.deleteMany({});
    await User.deleteMany({});
    await closeRedis();
    await mongoose.connection.close();
  });

  it('blocks citizen from admin endpoints with 403', async () => {
    await request(app).get('/api/admin/users').set('Authorization', 'Bearer ' + citizenToken).expect(403);
    await request(app)
      .put('/api/admin/users/' + citizenId + '/role')
      .set('Authorization', 'Bearer ' + citizenToken)
      .send({ role: 'admin' })
      .expect(403);
    await request(app)
      .get('/api/admin/reports/export')
      .set('Authorization', 'Bearer ' + citizenToken)
      .expect(403);
    await request(app)
      .post('/api/reports/' + reportId + '/after-image')
      .set('Authorization', 'Bearer ' + citizenToken)
      .attach('image', PNG_BUFFER, { filename: 'after.png', contentType: 'image/png' })
      .expect(403);
  });

  it('promotes citizen to authority, allows read/export, blocks role edit, and refreshes leaderboard cache', async () => {
    const lbBefore = await request(app)
      .get('/api/reports/leaderboard')
      .set('Authorization', 'Bearer ' + adminToken)
      .expect(200);
    if (isRedisReady()) expect(lbBefore.headers['x-cache']).toBe('MISS');

    const promo = await request(app)
      .put('/api/admin/users/' + citizenId + '/role')
      .set('Authorization', 'Bearer ' + adminToken)
      .send({ role: 'authority' })
      .expect(200);
    expect(promo.body.data.role).toBe('authority');

    const lbAfter = await request(app)
      .get('/api/reports/leaderboard')
      .set('Authorization', 'Bearer ' + adminToken)
      .expect(200);
    if (isRedisReady()) expect(lbAfter.headers['x-cache']).toBe('MISS');
    expect(lbAfter.body.data.find((u) => u._id === citizenId).role).toBe('authority');

    const list = await request(app)
      .get('/api/admin/users')
      .set('Authorization', 'Bearer ' + citizenToken)
      .expect(200);
    expect(list.body.count).toBe(2);

    await request(app)
      .get('/api/admin/reports/export')
      .set('Authorization', 'Bearer ' + citizenToken)
      .expect(200);

    await request(app)
      .put('/api/admin/users/' + adminId + '/role')
      .set('Authorization', 'Bearer ' + citizenToken)
      .send({ role: 'user' })
      .expect(403);

    await request(app)
      .put('/api/admin/users/' + adminId + '/role')
      .set('Authorization', 'Bearer ' + adminToken)
      .send({ role: 'user' })
      .expect(400);
  });

  it('deactivates user accounts and immediately blocks auth/login', async () => {
    const res = await request(app)
      .put('/api/admin/users/' + citizenId + '/role')
      .set('Authorization', 'Bearer ' + adminToken)
      .send({ isActive: false })
      .expect(200);
    expect(res.body.data.isActive).toBe(false);

    await request(app)
      .get('/api/auth/profile')
      .set('Authorization', 'Bearer ' + citizenToken)
      .expect(401);

    await request(app)
      .post('/api/auth/login')
      .send({ email: 'sam@example.com', password: 'password123' })
      .expect(403);
  });

  it('uploads after-cleanup photo, exports sanitized CSV, cleans orphan 404s, and deletes both files on removal', async () => {
    const beforeFiles = await fs.readdir(UPLOAD_DIR).catch(() => []);
    await request(app)
      .post('/api/reports/507f1f77bcf86cd799439011/after-image')
      .set('Authorization', 'Bearer ' + adminToken)
      .attach('image', PNG_BUFFER, { filename: 'orphan.png', contentType: 'image/png' })
      .expect(404);
    const afterMissingFiles = await fs.readdir(UPLOAD_DIR).catch(() => []);
    expect(afterMissingFiles).toEqual(beforeFiles);

    const uploadRes = await request(app)
      .post('/api/reports/' + reportId + '/after-image')
      .set('Authorization', 'Bearer ' + adminToken)
      .attach('image', PNG_BUFFER, { filename: 'cleaned.png', contentType: 'image/png' })
      .expect(200);

    expect(uploadRes.body.data.status).toBe('resolved');
    expect(uploadRes.body.data.resolvedAt).toBeDefined();
    expect(uploadRes.body.data.afterImages).toHaveLength(1);
    expect(uploadRes.body.data.afterImages[0].url).toMatch(/^\/uploads\/.+\.webp$/);
    afterFilename = uploadRes.body.data.afterImages[0].publicId;

    const csvRes = await request(app)
      .get('/api/admin/reports/export?status=resolved&garbageType=organic')
      .set('Authorization', 'Bearer ' + adminToken)
      .expect(200);

    expect(csvRes.headers['content-type']).toMatch(/text\/csv/);
    expect(csvRes.text).toContain('"ID","Category","Status"');
    expect(csvRes.text).toContain('Market lane pile, ""urgent""');
    expect(csvRes.text).toContain('"\'=FORMULA"');
    expect(csvRes.text).toContain('"-74.006"');

    await request(app)
      .delete('/api/reports/' + reportId)
      .set('Authorization', 'Bearer ' + adminToken)
      .expect(200);

    await expect(fs.access(path.join(UPLOAD_DIR, beforeFilename))).rejects.toThrow();
    await expect(fs.access(path.join(UPLOAD_DIR, afterFilename))).rejects.toThrow();
  });
});