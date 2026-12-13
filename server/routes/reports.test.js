const request = require('supertest');
const app = require('../test/app');
const mongoose = require('mongoose');
const Report = require('../models/Report');
const User = require('../models/User');

// Mock user for testing
const mockUser = {
  name: 'Test User',
  email: 'test@example.com',
  password: 'password123',
  phone: '1234567890'
};

describe('Reports API', () => {
  let authToken;
  let testUserId;
  let testReportId;

  beforeAll(async () => {
    // Connect to test database
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/cleanmap_test', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    // Create a test user
    const user = new User(mockUser);
    await user.save();
    testUserId = user._id;

    // Login to get auth token (using the auth endpoint)
    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({
        email: mockUser.email,
        password: mockUser.password
      })
      .expect(200);
    
    authToken = loginResponse.body.token;
  });

  afterAll(async () => {
    // Clean up test data
    await Report.deleteMany({});
    await User.deleteMany({});
    await mongoose.connection.close();
  });

  describe('POST /api/reports', () => {
    it('should create a new report with valid data', async () => {
      const reportData = {
        garbageType: 'plastic',
        description: 'Plastic waste found near the park',
        location: {
          coordinates: [-74.006, 40.7128]
        },
        priority: 'high'
      };

      const response = await request(app)
        .post('/api/reports')
        .set('Authorization', `Bearer ${authToken}`)
        .send(reportData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('garbageType', reportData.garbageType);
      expect(response.body.data).toHaveProperty('description', reportData.description);
      expect(response.body.data.location.coordinates).toEqual(reportData.location.coordinates);
      expect(response.body.data).toHaveProperty('priority', reportData.priority);
      
      testReportId = response.body.data._id;
    });

    it('should reject report with invalid coordinates', async () => {
      const reportData = {
        garbageType: 'plastic',
        description: 'Plastic waste found near the park',
        location: {
          coordinates: [-200, 40.7128] // Invalid longitude
        },
        priority: 'high'
      };

      const response = await request(app)
        .post('/api/reports')
        .set('Authorization', `Bearer ${authToken}`)
        .send(reportData)
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('should reject report with invalid garbage type', async () => {
      const reportData = {
        garbageType: 'invalid_type',
        description: 'Plastic waste found near the park',
        location: {
          coordinates: [-74.006, 40.7128]
        },
        priority: 'high'
      };

      const response = await request(app)
        .post('/api/reports')
        .set('Authorization', `Bearer ${authToken}`)
        .send(reportData)
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/reports', () => {
    it('should get all reports with pagination', async () => {
      const response = await request(app)
        .get('/api/reports')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should filter reports by status', async () => {
      const response = await request(app)
        .get('/api/reports?status=pending')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
    });
  });

  describe('GET /api/reports/:id', () => {
    it('should get a report by ID', async () => {
      const response = await request(app)
        .get(`/api/reports/${testReportId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data._id).toBe(testReportId);
    });

    it('should return 404 for non-existent report', async () => {
      const response = await request(app)
        .get('/api/reports/507f1f77bcf86cd799439011')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404);

      expect(response.body.success).toBe(false);
    });
  });

  describe('PUT /api/reports/:id/status', () => {
    it('should update report status', async () => {
      const updateData = { status: 'in_progress' };

      const response = await request(app)
        .put(`/api/reports/${testReportId}/status`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(updateData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe(updateData.status);
    });

    it('should reject invalid status update', async () => {
      const updateData = { status: 'invalid_status' };

      const response = await request(app)
        .put(`/api/reports/${testReportId}/status`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(updateData)
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('DELETE /api/reports/:id', () => {
    it('should delete a report', async () => {
      const response = await request(app)
        .delete(`/api/reports/${testReportId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
    });
  });
});