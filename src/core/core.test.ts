import { describe, expect, it } from 'vitest';
import { resolveEf, type EfVersion } from './ef.ts';
import { calculateEmission, pctChange, targetEmissionKg } from './formulas.ts';
import { convert, UnitConversionError } from './units.ts';
import { baselineOf, validateQuantity } from './validation.ts';
import { monthsElapsed, parsePeriod } from './period.ts';

const versions: EfVersion[] = [
  { id: 'v1', label: 'v1', publishedAt: '2025-01-01', factors: [{ activityTypeId: 'elec', value: 0.5, unit: 'kgCO2e', perUnit: 'kWh', source: 'test' }] },
];

describe('units', () => {
  it('converts within a dimension', () => {
    expect(convert(2, 'MWh', 'kWh')).toBe(2000);
    expect(convert(1500, 'kgCO2e', 'tCO2e')).toBe(1.5);
    expect(convert(3, 'm3', 'L')).toBe(3000);
  });
  it('refuses cross-dimension conversion', () => {
    expect(() => convert(1, 'kWh', 'kg')).toThrow(UnitConversionError);
  });
});

describe('formulas', () => {
  it('calculates with unit normalisation and frozen snapshot', () => {
    const ef = resolveEf(versions, 'v1', 'elec');
    expect(Object.isFrozen(ef)).toBe(true);
    const r = calculateEmission(2, 'MWh', ef);
    expect(r.normalizedQuantity).toBe(2000);
    expect(r.emissionKg).toBe(1000);
  });
  it('rejects negative quantities', () => {
    expect(() => calculateEmission(-1, 'kWh', resolveEf(versions, 'v1', 'elec'))).toThrow(RangeError);
  });
  it('target and pct change', () => {
    expect(targetEmissionKg(1000, 5)).toBe(950);
    expect(pctChange(0, 10)).toBeNull();
    expect(pctChange(100, 90)).toBeCloseTo(-10);
  });
  it('unknown EF version errors instead of falling back', () => {
    expect(() => resolveEf(versions, 'v9', 'elec')).toThrow();
  });
});

describe('validation', () => {
  it('flags spikes beyond ±20% of baseline', () => {
    const base = baselineOf([100, 100, 100]);
    expect(validateQuantity(125, base).map((i) => i.code)).toEqual(['SPIKE_UP']);
    expect(validateQuantity(70, base).map((i) => i.code)).toEqual(['SPIKE_DOWN']);
    expect(validateQuantity(110, base)).toEqual([]);
    expect(validateQuantity(-1, base)[0]?.severity).toBe('error');
  });
});

describe('period', () => {
  it('parses and counts elapsed months', () => {
    expect(parsePeriod('2026-11')).toEqual({ year: 2026, month: 11 });
    expect(() => parsePeriod('2026-13')).toThrow();
    expect(monthsElapsed(2026, new Date(2026, 11, 9))).toBe(12);
    expect(monthsElapsed(2025, new Date(2026, 0, 1))).toBe(12);
    expect(monthsElapsed(2027, new Date(2026, 0, 1))).toBe(0);
  });
});
