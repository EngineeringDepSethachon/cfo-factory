/**
 * Activity value validation — impossible values (errors) and spikes vs baseline (warnings).
 */

export type Severity = 'error' | 'warning';

export interface ValidationIssue {
  severity: Severity;
  code: 'NOT_A_NUMBER' | 'NEGATIVE' | 'ZERO' | 'SPIKE_UP' | 'SPIKE_DOWN';
  messageTh: string;
}

export const SPIKE_THRESHOLD_PCT = 20;

/** Baseline = mean of up to the last `window` prior values (ignores non-positive). */
export function baselineOf(priorValues: readonly number[], window = 3): number | null {
  const usable = priorValues.filter((v) => Number.isFinite(v) && v > 0).slice(-window);
  if (usable.length === 0) return null;
  return usable.reduce((s, v) => s + v, 0) / usable.length;
}

export function validateQuantity(
  quantity: number,
  baseline: number | null,
  thresholdPct = SPIKE_THRESHOLD_PCT,
): ValidationIssue[] {
  if (!Number.isFinite(quantity)) {
    return [{ severity: 'error', code: 'NOT_A_NUMBER', messageTh: 'ปริมาณต้องเป็นตัวเลข' }];
  }
  if (quantity < 0) {
    return [{ severity: 'error', code: 'NEGATIVE', messageTh: 'ปริมาณติดลบไม่ได้' }];
  }
  const issues: ValidationIssue[] = [];
  if (quantity === 0) {
    issues.push({ severity: 'warning', code: 'ZERO', messageTh: 'ปริมาณเป็นศูนย์ — ยืนยันว่าไม่มีการใช้จริงในเดือนนี้' });
  }
  if (baseline !== null && baseline > 0 && quantity > 0) {
    const diff = ((quantity - baseline) / baseline) * 100;
    if (diff > thresholdPct) {
      issues.push({ severity: 'warning', code: 'SPIKE_UP', messageTh: `สูงกว่าค่าฐานของโรงงาน ${diff.toFixed(1)}% (เกณฑ์ ±${thresholdPct}%)` });
    } else if (diff < -thresholdPct) {
      issues.push({ severity: 'warning', code: 'SPIKE_DOWN', messageTh: `ต่ำกว่าค่าฐานของโรงงาน ${Math.abs(diff).toFixed(1)}% (เกณฑ์ ±${thresholdPct}%)` });
    }
  }
  return issues;
}
