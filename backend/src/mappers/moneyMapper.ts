import { ValidationError } from '../errors/AppError';

/**
 * Converts a decimal major-unit price (e.g. 499.50) to exact integer minor units (paise).
 * Uses string splitting instead of binary floating-point multiplication to avoid precision drift.
 */
export function toMinorUnits(majorAmount: number): number {
  if (!Number.isFinite(majorAmount) || majorAmount < 0) {
    throw new ValidationError('Amount must be a non-negative finite number');
  }

  const fixed = majorAmount.toString();
  const match = /^(\d+)(?:\.(\d+))?$/.exec(fixed);
  if (!match) {
    throw new ValidationError('Amount must be a valid non-negative decimal');
  }

  const wholePart = match[1];
  const fracPart = match[2] ?? '';
  if (fracPart.length > 2) {
    throw new ValidationError('Amount cannot have more than 2 decimal places');
  }

  const paddedFrac = fracPart.padEnd(2, '0');
  return Number.parseInt(wholePart, 10) * 100 + Number.parseInt(paddedFrac, 10);
}

/**
 * Converts integer minor units (paise) to a major-unit decimal representation for API responses.
 */
export function toMajorUnits(minorAmount: number): number {
  if (!Number.isInteger(minorAmount) || minorAmount < 0) {
    throw new ValidationError('Minor unit amount must be a non-negative integer');
  }
  return minorAmount / 100;
}
