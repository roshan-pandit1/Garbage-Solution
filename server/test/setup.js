// Test setup file
const mongoose = require('mongoose');

// Connect to test database before all tests
beforeAll(async () => {
  // Use a test database
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/cleanmap_test', {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });
});

// Close database connection after all tests
afterAll(async () => {
  await mongoose.connection.close();
});