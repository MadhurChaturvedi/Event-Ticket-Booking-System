'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.openApiSpec = void 0;
exports.openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Event Ticket Booking System API',
    version: '1.0.0',
    description:
      'Production-quality Event Ticket Booking API with MongoDB ACID transactions, Redis caching/rate-limiting/refresh-token rotation, and role-based access control.',
  },
  servers: [{ url: '/api', description: 'API base path' }],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      ErrorEnvelope: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
              details: { type: 'array', items: { type: 'object' } },
            },
            required: ['code', 'message'],
          },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Health check for MongoDB and Redis',
        responses: {
          200: { description: 'All dependencies up' },
          503: { description: 'One or more dependencies degraded' },
        },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new user account',
        responses: {
          201: { description: 'User registered' },
          400: { description: 'Validation error' },
          409: { description: 'Email already exists' },
          429: { description: 'Rate limited' },
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Log in with email & password (issues JWT + httpOnly refresh cookie)',
        responses: {
          200: { description: 'Authenticated' },
          401: { description: 'Invalid credentials' },
          429: { description: 'Rate limited' },
        },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotate refresh token cookie and issue new access JWT',
        responses: {
          200: { description: 'Tokens rotated' },
          401: { description: 'Invalid, expired, or reused refresh token' },
        },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Revoke refresh token in Redis and clear cookie',
        responses: {
          200: { description: 'Logged out' },
        },
      },
    },
    '/events': {
      get: {
        tags: ['Events'],
        summary: 'List upcoming events (sorted ascending by dateTime)',
        security: [{ BearerAuth: [] }],
        responses: { 200: { description: 'Paginated upcoming events' } },
      },
      post: {
        tags: ['Events'],
        summary: 'Create a new event (admin only)',
        security: [{ BearerAuth: [] }],
        responses: {
          201: { description: 'Event created' },
          403: { description: 'Forbidden' },
          409: { description: 'Duplicate eventCode' },
        },
      },
    },
    '/events/search': {
      get: {
        tags: ['Events'],
        summary: 'Search upcoming events with combinable filters (cached in Redis)',
        security: [{ BearerAuth: [] }],
        responses: { 200: { description: 'Filtered paginated events' } },
      },
    },
    '/events/{id}': {
      put: {
        tags: ['Events'],
        summary: 'Update event metadata without altering seat counts (admin only)',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Event updated' },
          403: { description: 'Forbidden' },
          404: { description: 'Not found' },
          409: { description: 'Duplicate eventCode' },
        },
      },
      delete: {
        tags: ['Events'],
        summary: 'Delete event if it has no confirmed bookings (admin only)',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Event deleted' },
          403: { description: 'Forbidden' },
          404: { description: 'Not found' },
          409: { description: 'Event has confirmed bookings' },
        },
      },
    },
    '/events/{id}/book': {
      post: {
        tags: ['Bookings'],
        summary:
          'Book up to 5 tickets per user per event transactionally with optional Idempotency-Key header',
        security: [{ BearerAuth: [] }],
        responses: {
          201: { description: 'Booking confirmed' },
          400: { description: 'Invalid ticket count or exceeds 5 per request' },
          404: { description: 'Event not found' },
          409: { description: 'Sold out, insufficient seats, or user 5-ticket limit exceeded' },
          422: { description: 'Event already started' },
        },
      },
    },
    '/events/{id}/add-seats': {
      post: {
        tags: ['Events'],
        summary: 'Increment totalSeats and seatsAvailable (admin only)',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Seats added' },
          403: { description: 'Forbidden' },
          404: { description: 'Event not found' },
        },
      },
    },
    '/bookings/me': {
      get: {
        tags: ['Bookings'],
        summary: 'List authenticated user bookings newest first with canCancel flag',
        security: [{ BearerAuth: [] }],
        responses: { 200: { description: 'User bookings' } },
      },
    },
    '/bookings/{id}/cancel': {
      post: {
        tags: ['Bookings'],
        summary: 'Cancel confirmed booking owned by user before event start',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Booking cancelled and seats returned' },
          404: { description: 'Booking not found' },
          409: { description: 'Already cancelled' },
          422: { description: 'Event already started' },
        },
      },
    },
  },
};
