/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.js'],
  clearMocks: true,
  collectCoverageFrom: ['src/**/*.js', '!src/server.js', '!src/scripts/**', '!src/docs/**'],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'text-summary', 'lcov'],
  reporters: [
    'default',
    [
      'jest-html-reporter',
      {
        pageTitle: 'Event Ticket Booking System — Backend Test Report',
        outputPath: 'coverage/test-report.html',
        includeFailureMsg: true,
      },
    ],
  ],
};
