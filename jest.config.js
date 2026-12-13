module.exports = {
  testEnvironment: 'node',
  testMatch: [
    '**/server/routes/**/*.test.js'
  ],
  collectCoverageFrom: [
    'server/routes/**/*.js'
  ],
  coverageDirectory: 'coverage',
  verbose: true,
  setupFilesAfterEnv: ['<rootDir>/server/test/setup.js']
};