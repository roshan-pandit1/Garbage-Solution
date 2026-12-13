const path = require('path');
const fs = require('fs/promises');
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../test/app');
const User = require('../models/User');
const Report = require('../models/Report');

const PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

describe('Upload API', () => {
  let authToken;
  const createdFiles = [];

  beforeAll(async () => {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/cleanmap_test', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    await User.deleteMany({ email: 'uploader@example.com' });
    const reg = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Upload Tester',
        email: 'uploader@example.com',
        password: 'password123',
      })
      .expect(201);

    authToken = reg.body.token;
  });

  afterAll(async () => {
    for (const file of createdFiles) {
      await fs.unlink(path.join(__dirname, '..', 'uploads', file)).catch(() => {});
    }
    await Report.deleteMany({});
    await User.deleteMany({ email: 'uploader@example.com' });
    await mongoose.connection.close();
  });

  describe('POST /api/reports with image upload', () => {
    it('should accept a valid image upload', async () => {
      const response = await request(app)
        .post('/api/reports')
        .set('Authorization', 'Bearer ' + authToken)
        .field('garbageType', 'plastic')
        .field('description', 'Test report with PNG image')
        .field('priority', 'medium')
        .field('location', JSON.stringify({ coordinates: [-74.006, 40.7128] }))
        .attach('image', PNG_BUFFER, { filename: 'test.png', contentType: 'image/png' })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.garbageType).toBe('plastic');
      expect(response.body.data.images).toHaveLength(1);
      expect(response.body.data.images[0].url).toMatch(/^\/uploads\/.+\.webp$/);
      createdFiles.push(response.body.data.images[0].publicId);
    });

    it('should reject non-image file uploads', async () => {
      const response = await request(app)
        .post('/api/reports')
        .set('Authorization', 'Bearer ' + authToken)
        .field('garbageType', 'plastic')
        .field('location', JSON.stringify({ coordinates: [-74.006, 40.7128] }))
        .attach('image', Buffer.from('plain text file'), {
          filename: 'not-an-image.txt',
          contentType: 'text/plain',
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });
});