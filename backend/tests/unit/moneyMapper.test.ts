import { toMajorUnits, toMinorUnits } from '../../src/mappers/moneyMapper';

describe('moneyMapper', () => {
  it('converts decimal prices to integer paise without floating-point drift', () => {
    expect(toMinorUnits(0)).toBe(0);
    expect(toMinorUnits(19.99)).toBe(1999);
    expect(toMinorUnits(499.5)).toBe(49950);
    expect(toMinorUnits(1250)).toBe(125000);
  });

  it('converts integer paise to decimal major units cleanly', () => {
    expect(toMajorUnits(0)).toBe(0);
    expect(toMajorUnits(1999)).toBe(19.99);
    expect(toMajorUnits(49950)).toBe(499.5);
    expect(toMajorUnits(125000)).toBe(1250);
  });

  it('rejects negative or non-finite values', () => {
    expect(() => toMinorUnits(-1)).toThrow();
    expect(() => toMinorUnits(Number.NaN)).toThrow();
    expect(() => toMinorUnits(12.345)).toThrow();
    expect(() => toMinorUnits(Infinity)).toThrow();
  });
});
