import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  clearMocks: true,
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/server.ts',
    '!src/scripts/**',
    '!src/docs/**',
  ],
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

export default config;
