/** Reporting period helpers. Period format: "YYYY-MM". Fiscal year = calendar year (Jan–Dec) in stage 1. */

export type Period = `${number}-${string}`;

const PERIOD_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isPeriod(value: string): value is Period {
  return PERIOD_RE.test(value);
}

export function toPeriod(year: number, month1to12: number): Period {
  return `${year}-${String(month1to12).padStart(2, '0')}` as Period;
}

export function parsePeriod(p: string): { year: number; month: number } {
  const m = PERIOD_RE.exec(p);
  if (!m) throw new RangeError(`รูปแบบงวดไม่ถูกต้อง: "${p}" (ต้องเป็น YYYY-MM)`);
  return { year: Number(m[1]), month: Number(m[2]) };
}

export function monthsOfYear(year: number): Period[] {
  return Array.from({ length: 12 }, (_, i) => toPeriod(year, i + 1));
}

export const THAI_MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'] as const;

/** Number of months of `year` already elapsed at `today` (0–12). */
export function monthsElapsed(year: number, today: Date): number {
  const y = today.getFullYear();
  if (year < y) return 12;
  if (year > y) return 0;
  return today.getMonth() + 1;
}
