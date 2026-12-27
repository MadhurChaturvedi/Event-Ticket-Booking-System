'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.isDuplicateKeyError = isDuplicateKeyError;
/**
 * Returns true if the error is a MongoDB E11000 duplicate key error.
 */
function isDuplicateKeyError(err) {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === 11000;
}
