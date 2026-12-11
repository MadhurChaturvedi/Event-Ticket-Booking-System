/**
 * Escapes all RegExp metacharacters in untrusted user input for safe literal substring matching.
 */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
