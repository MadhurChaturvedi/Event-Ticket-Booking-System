'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.createAuthRouter = createAuthRouter;
const express_1 = require('express');
const validate_1 = require('../middleware/validate');
const authSchemas_1 = require('../schemas/authSchemas');
function createAuthRouter(controller, authRateLimiter) {
  const router = (0, express_1.Router)();
  router.post(
    '/register',
    authRateLimiter,
    (0, validate_1.validate)({ body: authSchemas_1.registerSchema }),
    controller.register,
  );
  router.post(
    '/login',
    authRateLimiter,
    (0, validate_1.validate)({ body: authSchemas_1.loginSchema }),
    controller.login,
  );
  router.post('/refresh', controller.refresh);
  router.post('/logout', controller.logout);
  return router;
}
