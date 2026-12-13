const dotenv = require('dotenv');

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'cleanmap_test_secret_key';

module.exports = require('../app');