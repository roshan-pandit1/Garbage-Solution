const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../test/app');
const User = require('../models/User');
const Report = require('../models/Report');

describe('Reports API & RBAC', () => {
  let citizenToken;
  let otherCitizenToken;
  let adminToken;
  let testReportId;

  beforeAll(async () => {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/cleanmap_test', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    await Report.deleteMany({});
    await User.deleteMany({});

    const citizenRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Citizen One', email: 'citizen1@example.com', password: 'password123' })
      .expect(201);
    citizenToken = citizenRes.body.token;

    const otherRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Citizen Two', email: 'citizen2@example.com', password: 'password123' })
      .expect(201);
    otherCitizenToken = otherRes.body.token;

    await User.create({
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'password123',
      role: 'admin',
    });
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: 'password123' })
      .expect(200);
    adminToken = adminLogin.body.token;
  });

  afterAll(async () => {
    await Report.deleteMany({});
    await User.deleteMany({});
    await mongoose.connection.close();
  });

  describe('POST /api/reports', () => {
    it('creates a valid report and awards ecoPoints', async () => {
      const reportData = {
        garbageType: 'plastic',
        description: 'Overflowing bin near park gate',
        location: { coordinates: [77.209, 28.6139], address: 'Central Park Gate' },
        priority: 'high',
      };

      const response = await request(app)
        .post('/api/reports')
        .set('Authorization', 'Bearer ' + citizenToken)
        .send(reportData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('garbageType', 'plastic');
      expect(response.body.data.location.coordinates).toEqual([77.209, 28.6139]);
      testReportId = response.body.data._id;

      const updatedUser = await User.findOne({ email: 'citizen1@example.com' });
      expect(updatedUser.ecoPoints).toBe(10);
    });

    it('rejects invalid coordinates with 400', async () => {
      const response = await request(app)
        .post('/api/reports')
        .set('Authorization', 'Bearer ' + citizenToken)
        .send({ garbageType: 'plastic', location: { coordinates: [250, 99] } })
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('rejects invalid garbageType with 400', async () => {
      const response = await request(app)
        .post('/api/reports')
        .set('Authorization', 'Bearer ' + citizenToken)
        .send({ garbageType: 'nuclear', location: { coordinates: [77.2, 28.6] } })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/reports, /my, /stats, /:id', () => {
    it('gets paginated reports with geospatial radius filter', async () => {
      const response = await request(app)
        .get('/api/reports?page=1&limit=5&longitude=77.209&latitude=28.6139&radiusKm=5')
        .set('Authorization', 'Bearer ' + citizenToken)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
      expect(response.body.data.length).toBe(1);
      expect(response.body.pagination.total).toBe(1);
    });

    it('gets only logged-in user reports via /api/reports/my', async () => {
      const mine = await request(app)
        .get('/api/reports/my')
        .set('Authorization', 'Bearer ' + citizenToken)
        .expect(200);
      expect(mine.body.data.length).toBe(1);

      const otherMine = await request(app)
        .get('/api/reports/my')
        .set('Authorization', 'Bearer ' + otherCitizenToken)
        .expect(200);
      expect(otherMine.body.data.length).toBe(0);
    });

    it('returns aggregated stats via /api/reports/stats', async () => {
      const response = await request(app)
        .get('/api/reports/stats')
        .set('Authorization', 'Bearer ' + citizenToken)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.total).toBe(1);
      expect(response.body.data.byType).toEqual(
        expect.arrayContaining([{ name: 'plastic', count: 1 }])
      );
    });

    it('gets a report by ID and rejects malformed or missing IDs', async () => {
      const ok = await request(app)
        .get('/api/reports/' + testReportId)
        .set('Authorization', 'Bearer ' + citizenToken)
        .expect(200);
      expect(ok.body.data._id).toBe(testReportId);

      await request(app)
        .get('/api/reports/not-an-object-id')
        .set('Authorization', 'Bearer ' + citizenToken)
        .expect(400);

      await request(app)
        .get('/api/reports/507f1f77bcf86cd799439011')
        .set('Authorization', 'Bearer ' + citizenToken)
        .expect(404);
    });
  });

  describe('RBAC on PUT /:id/status and DELETE /:id', () => {
    it('blocks regular citizen from updating status with 403', async () => {
      await request(app)
        .put('/api/reports/' + testReportId + '/status')
        .set('Authorization', 'Bearer ' + citizenToken)
        .send({ status: 'verified' })
        .expect(403);
    });

    it('allows admin to update status and sets resolvedAt on resolved', async () => {
      await request(app)
        .put('/api/reports/' + testReportId + '/status')
        .set('Authorization', 'Bearer ' + adminToken)
        .send({ status: 'bogus_status' })
        .expect(400);

      const res = await request(app)
        .put('/api/reports/' + testReportId + '/status')
        .set('Authorization', 'Bearer ' + adminToken)
        .send({ status: 'resolved' })
        .expect(200);

      expect(res.body.data.status).toBe('resolved');
      expect(res.body.data.resolvedAt).toBeDefined();
    });

    it('blocks non-owner citizen from deleting report (403) and allows owner (200)', async () => {
      await request(app)
        .delete('/api/reports/' + testReportId)
        .set('Authorization', 'Bearer ' + otherCitizenToken)
        .expect(403);

      const del = await request(app)
        .delete('/api/reports/' + testReportId)
        .set('Authorization', 'Bearer ' + citizenToken)
        .expect(200);

      expect(del.body.success).toBe(true);
    });
  });
});