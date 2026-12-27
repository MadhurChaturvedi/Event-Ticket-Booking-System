'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.authorize = authorize;
const AppError_1 = require('../errors/AppError');
/**
 * Restricts route access to users having one of the allowed roles.
 */
function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      next(new AppError_1.UnauthorizedError('UNAUTHORIZED', 'Authentication required'));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(
        new AppError_1.ForbiddenError(
          'FORBIDDEN',
          'You do not have permission to perform this action',
        ),
      );
      return;
    }
    next();
  };
}
