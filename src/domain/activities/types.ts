import type { EfSnapshot, Scope } from '../../core/ef.ts';
import type { Unit } from '../../core/units.ts';

export interface ActivityType {
  id: string;
  nameTh: string;
  scope: Scope;
  category: string;
  defaultUnit: Unit;
  /** units the operator may enter (converted to the EF unit) */
  allowedUnits: readonly Unit[];
  evidenceHintTh: string;
}

export type VerificationStatus = 'verified' | 'unverified';

export interface ActivityIssue {
  severity: 'error' | 'warning';
  code: string;
  messageTh: string;
}

export interface ActivityRecord extends EfSnapshot {
  id: string;
  plant_id: string;
  reporting_period: string; // YYYY-MM
  activity_type_id: string;
  scope: Scope;
  quantity: number;
  unit: Unit;
  /** quantity converted to the EF unit */
  normalized_quantity: number;
  emission_kg: number;
  evidence_ref: string | null;
  verification: VerificationStatus;
  warnings: readonly ActivityIssue[];
  note: string;
  created_at: string;
  updated_at: string;
}
