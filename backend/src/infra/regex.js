'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.escapeRegex = escapeRegex;
/**
 * Escapes all RegExp metacharacters in untrusted user input for safe literal substring matching.
 */
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
