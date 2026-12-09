/**
 * CFO emission formula: E (kgCO2e) = Activity × unit-conversion × EF
 * Returns the full breakdown so the inspector/report can show the exact arithmetic.
 */
import type { EfSnapshot } from './ef.ts';
import { conversionFactor, type Unit } from './units.ts';

export interface EmissionBreakdown {
  quantity: number;
  quantityUnit: Unit;
  conversionFactor: number;
  normalizedQuantity: number;
  normalizedUnit: Unit;
  efValue: number;
  efUnit: string;
  emissionKg: number;
}

export function calculateEmission(quantity: number, quantityUnit: Unit, ef: EfSnapshot): EmissionBreakdown {
  if (!Number.isFinite(quantity)) throw new RangeError('ปริมาณกิจกรรมต้องเป็นตัวเลข');
  if (quantity < 0) throw new RangeError('ปริมาณกิจกรรมต้องไม่ติดลบ');
  const factor = conversionFactor(quantityUnit, ef.ef_per_unit);
  const normalizedQuantity = quantity * factor;
  return {
    quantity,
    quantityUnit,
    conversionFactor: factor,
    normalizedQuantity,
    normalizedUnit: ef.ef_per_unit,
    efValue: ef.ef_value,
    efUnit: ef.ef_unit,
    emissionKg: normalizedQuantity * ef.ef_value,
  };
}

/** Linear target: base × (1 − reduction%) */
export function targetEmissionKg(baseEmissionKg: number, reductionPct: number): number {
  if (reductionPct < 0 || reductionPct > 100) throw new RangeError('เป้าลด (%) ต้องอยู่ระหว่าง 0–100');
  return baseEmissionKg * (1 - reductionPct / 100);
}

/** Percentage change a→b; null when a is 0 (undefined comparison). */
export function pctChange(previous: number, current: number): number | null {
  if (previous === 0) return null;
  return ((current - previous) / previous) * 100;
}
