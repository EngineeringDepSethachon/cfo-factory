/** Audit-readiness checks over already plant-scoped activity records. */
import type { ActivityRecord } from '../activities/types.ts';

export interface Readiness {
  total: number;
  missingEvidence: number;
  unverified: number;
  flagged: number;
  /** share of records with evidence attached, 0–100 */
  evidencePct: number;
}

export function readinessOf(records: readonly ActivityRecord[]): Readiness {
  const total = records.length;
  const missingEvidence = records.filter((r) => !r.evidence_ref).length;
  const unverified = records.filter((r) => r.verification !== 'verified').length;
  const flagged = records.filter((r) => r.warnings.length > 0).length;
  return {
    total,
    missingEvidence,
    unverified,
    flagged,
    evidencePct: total === 0 ? 100 : ((total - missingEvidence) / total) * 100,
  };
}
