'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const moneyMapper_1 = require('../../src/mappers/moneyMapper');
describe('moneyMapper', () => {
  it('converts decimal prices to integer paise without floating-point drift', () => {
    expect((0, moneyMapper_1.toMinorUnits)(0)).toBe(0);
    expect((0, moneyMapper_1.toMinorUnits)(19.99)).toBe(1999);
    expect((0, moneyMapper_1.toMinorUnits)(499.5)).toBe(49950);
    expect((0, moneyMapper_1.toMinorUnits)(1250)).toBe(125000);
  });
  it('converts integer paise to decimal major units cleanly', () => {
    expect((0, moneyMapper_1.toMajorUnits)(0)).toBe(0);
    expect((0, moneyMapper_1.toMajorUnits)(1999)).toBe(19.99);
    expect((0, moneyMapper_1.toMajorUnits)(49950)).toBe(499.5);
    expect((0, moneyMapper_1.toMajorUnits)(125000)).toBe(1250);
  });
  it('rejects negative or non-finite values', () => {
    expect(() => (0, moneyMapper_1.toMinorUnits)(-1)).toThrow();
    expect(() => (0, moneyMapper_1.toMinorUnits)(Number.NaN)).toThrow();
    expect(() => (0, moneyMapper_1.toMinorUnits)(12.345)).toThrow();
    expect(() => (0, moneyMapper_1.toMinorUnits)(Infinity)).toThrow();
  });
});
