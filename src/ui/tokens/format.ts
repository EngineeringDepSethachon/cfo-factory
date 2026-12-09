/** Display formatting only — no calculation lives here. */
import type { Scope } from '../../core/ef.ts';

const nf = (min: number, max: number) => new Intl.NumberFormat('th-TH', { minimumFractionDigits: min, maximumFractionDigits: max });
const f0 = nf(0, 0);
const f1 = nf(1, 1);
const f2 = nf(2, 2);
const f3 = nf(3, 3);

export const fmtT = (kg: number) => f1.format(kg / 1000);
export const fmtT2 = (kg: number) => f2.format(kg / 1000);
export const fmtKg = (kg: number) => f0.format(kg);
export const fmtQty = (n: number) => (Math.abs(n) >= 100 ? f0.format(n) : f2.format(n));
export const fmtPct = (n: number) => f1.format(n);
export const fmtEf = (n: number) => (n >= 10 ? f2.format(n) : nf(4, 4).format(n));
export const fmt3 = (n: number) => f3.format(n);

export const fmtSigned = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${f1.format(Math.abs(n))}`;

export const SCOPE_LABEL: Record<Scope, string> = {
  1: 'Scope 1 · ทางตรง',
  2: 'Scope 2 · พลังงานทางอ้อม',
  3: 'Scope 3 · ทางอ้อมอื่น',
};

export const SCOPE_SHORT: Record<Scope, string> = { 1: 'S1', 2: 'S2', 3: 'S3' };

export const scopeVar = (s: Scope) => `var(--scope${s})`;

export function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  return new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeStyle: 'short' }).format(d);
}
