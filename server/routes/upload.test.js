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
  let uploadedReportId;
  let uploadedFilename;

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
    if (uploadedFilename) {
      await fs.unlink(path.join(__dirname, '..', 'uploads', uploadedFilename)).catch(() => {});
    }
    await Report.deleteMany({});
    await User.deleteMany({ email: 'uploader@example.com' });
    await mongoose.connection.close();
  });

  describe('POST /api/reports with image upload', () => {
    it('accepts a valid PNG, converts to WebP, and removes file on report delete', async () => {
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
      expect(response.body.data.images).toHaveLength(1);
      expect(response.body.data.images[0].url).toMatch(/^\/uploads\/.+\.webp$/);

      uploadedReportId = response.body.data._id;
      uploadedFilename = response.body.data.images[0].publicId;

      await request(app)
        .delete('/api/reports/' + uploadedReportId)
        .set('Authorization', 'Bearer ' + authToken)
        .expect(200);

      await expect(
        fs.access(path.join(__dirname, '..', 'uploads', uploadedFilename))
      ).rejects.toThrow();
    });

    it('rejects non-image MIME uploads with 400', async () => {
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

    it('rejects spoofed JPEG MIME containing plain text via Sharp with 400', async () => {
      const response = await request(app)
        .post('/api/reports')
        .set('Authorization', 'Bearer ' + authToken)
        .field('garbageType', 'plastic')
        .field('location', JSON.stringify({ coordinates: [-74.006, 40.7128] }))
        .attach('image', Buffer.from('not real jpeg bytes'), {
          filename: 'fake.jpg',
          contentType: 'image/jpeg',
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });
});