/**
 * Unit conversion — pure, explicit factors only.
 * Every unit belongs to exactly one dimension; conversion across dimensions is an error.
 */

export type Dimension = 'energy' | 'mass' | 'volume' | 'emission';

export type Unit = 'kWh' | 'MWh' | 'kg' | 't' | 'L' | 'm3' | 'kgCO2e' | 'tCO2e';

interface UnitDef {
  dimension: Dimension;
  /** factor to convert 1 of this unit into the dimension's base unit */
  toBase: number;
  labelTh: string;
}

/** Base units: energy=kWh, mass=kg, volume=L, emission=kgCO2e */
export const UNITS: Readonly<Record<Unit, UnitDef>> = Object.freeze({
  kWh: { dimension: 'energy', toBase: 1, labelTh: 'กิโลวัตต์-ชั่วโมง' },
  MWh: { dimension: 'energy', toBase: 1000, labelTh: 'เมกะวัตต์-ชั่วโมง' },
  kg: { dimension: 'mass', toBase: 1, labelTh: 'กิโลกรัม' },
  t: { dimension: 'mass', toBase: 1000, labelTh: 'ตัน' },
  L: { dimension: 'volume', toBase: 1, labelTh: 'ลิตร' },
  m3: { dimension: 'volume', toBase: 1000, labelTh: 'ลูกบาศก์เมตร' },
  kgCO2e: { dimension: 'emission', toBase: 1, labelTh: 'กิโลกรัมคาร์บอนไดออกไซด์เทียบเท่า' },
  tCO2e: { dimension: 'emission', toBase: 1000, labelTh: 'ตันคาร์บอนไดออกไซด์เทียบเท่า' },
});

export class UnitConversionError extends Error {}

export function isUnit(value: string): value is Unit {
  return Object.prototype.hasOwnProperty.call(UNITS, value);
}

/** Returns the multiplicative factor from `from` to `to`. Throws if dimensions differ. */
export function conversionFactor(from: Unit, to: Unit): number {
  const a = UNITS[from];
  const b = UNITS[to];
  if (a.dimension !== b.dimension) {
    throw new UnitConversionError(`แปลงหน่วยข้ามมิติไม่ได้: ${from} (${a.dimension}) → ${to} (${b.dimension})`);
  }
  return a.toBase / b.toBase;
}

export function convert(value: number, from: Unit, to: Unit): number {
  return value * conversionFactor(from, to);
}

export const kgToTonnes = (kg: number): number => kg / 1000;
