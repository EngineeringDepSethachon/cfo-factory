/**
 * Activity record service: create (calculate + EF snapshot + anomaly check) and evidence linking.
 * Every mutation returns the audit entries describing it; callers must append them.
 */
import { latestEfVersion, resolveEf, type EfVersion } from '../../core/ef.ts';
import { calculateEmission } from '../../core/formulas.ts';
import { isPeriod } from '../../core/period.ts';
import { convert, type Unit } from '../../core/units.ts';
import { baselineOf, validateQuantity } from '../../core/validation.ts';
import { makeAuditEntry, type AuditEntry } from '../audit/log.ts';
import type { ActivityIssue, ActivityRecord, ActivityType } from './types.ts';

export interface NewActivityInput {
  plant_id: string;
  reporting_period: string;
  activity_type_id: string;
  quantity: number;
  unit: Unit;
  ef_version_id: string;
  evidence_ref: string | null;
  note: string;
}

export interface ActivityContext {
  activityTypes: readonly ActivityType[];
  efVersions: readonly EfVersion[];
  existing: readonly ActivityRecord[];
  plantIds: ReadonlySet<string>;
  actor: string;
  now: string;
}

export type CreateResult =
  | { ok: true; record: ActivityRecord; audit: AuditEntry[]; warnings: ActivityIssue[] }
  | { ok: false; errors: ActivityIssue[] };

/** Prior quantities (in `unit`) of the same plant + activity, strictly before `period`. */
export function priorQuantities(existing: readonly ActivityRecord[], plantId: string, activityTypeId: string, period: string, unit: Unit): number[] {
  return existing
    .filter((r) => r.plant_id === plantId && r.activity_type_id === activityTypeId && r.reporting_period < period)
    .sort((a, b) => a.reporting_period.localeCompare(b.reporting_period))
    .map((r) => convert(r.quantity, r.unit, unit));
}

/** Records already entered for one plant + period + activity (used by entry UI). */
export function entriesFor(existing: readonly ActivityRecord[], plantId: string, period: string, activityTypeId: string): ActivityRecord[] {
  return existing.filter((r) => r.plant_id === plantId && r.reporting_period === period && r.activity_type_id === activityTypeId);
}

/** Pure pre-check used by the quick-add row while typing. */
export function precheckActivity(input: NewActivityInput, ctx: Omit<ActivityContext, 'actor' | 'now'>): ActivityIssue[] {
  const issues: ActivityIssue[] = [];
  if (!ctx.plantIds.has(input.plant_id)) issues.push({ severity: 'error', code: 'UNKNOWN_PLANT', messageTh: 'ไม่พบโรงงาน' });
  if (!isPeriod(input.reporting_period)) issues.push({ severity: 'error', code: 'BAD_PERIOD', messageTh: 'งวดต้องเป็นรูปแบบ YYYY-MM' });
  const type = ctx.activityTypes.find((t) => t.id === input.activity_type_id);
  if (!type) {
    issues.push({ severity: 'error', code: 'UNKNOWN_ACTIVITY', messageTh: 'ไม่พบประเภทกิจกรรม' });
    return issues;
  }
  if (!type.allowedUnits.includes(input.unit)) {
    issues.push({ severity: 'error', code: 'BAD_UNIT', messageTh: `หน่วย ${input.unit} ใช้กับ "${type.nameTh}" ไม่ได้` });
    return issues;
  }
  const baseline = baselineOf(priorQuantities(ctx.existing, input.plant_id, input.activity_type_id, input.reporting_period, input.unit));
  issues.push(...validateQuantity(input.quantity, baseline));
  const dup = ctx.existing.some(
    (r) => r.plant_id === input.plant_id && r.activity_type_id === input.activity_type_id && r.reporting_period === input.reporting_period,
  );
  if (dup) issues.push({ severity: 'warning', code: 'DUPLICATE_PERIOD', messageTh: 'มีรายการนี้ในงวดเดียวกันแล้ว — จะถูกนับรวม (เช่น บิลหลายใบ)' });
  if (!input.evidence_ref) issues.push({ severity: 'warning', code: 'NO_EVIDENCE', messageTh: 'ยังไม่แนบหลักฐาน (บิล/ใบแจ้งหนี้)' });
  return issues;
}

/**
 * EF version for new entries in a reporting year: reuse the version already locked by that
 * year's records (keeps one EF basis per inventory year); otherwise the latest published.
 */
export function efVersionForYear(existing: readonly ActivityRecord[], versions: readonly EfVersion[], year: number): string | undefined {
  const used = existing.filter((r) => r.reporting_period.startsWith(`${year}-`)).map((r) => r.ef_version_id);
  if (used.length) {
    const counts = new Map<string, number>();
    for (const id of used) counts.set(id, (counts.get(id) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]![0];
  }
  return latestEfVersion(versions)?.id;
}

let idSeq = 0;
function newActivityId(now: string): string {
  idSeq += 1;
  return `act_${now.replace(/\D/g, '').slice(0, 14)}_${idSeq.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function createActivity(input: NewActivityInput, ctx: ActivityContext): CreateResult {
  const issues = precheckActivity(input, ctx);
  const errors = issues.filter((i) => i.severity === 'error');
  if (errors.length) return { ok: false, errors };
  const type = ctx.activityTypes.find((t) => t.id === input.activity_type_id)!;

  let ef;
  try {
    ef = resolveEf(ctx.efVersions, input.ef_version_id, type.id);
  } catch (e) {
    return { ok: false, errors: [{ severity: 'error', code: 'EF_MISSING', messageTh: (e as Error).message }] };
  }
  const calc = calculateEmission(input.quantity, input.unit, ef);
  const warnings = issues.filter((i) => i.severity === 'warning' && i.code !== 'NO_EVIDENCE');
  const record: ActivityRecord = Object.freeze({
    id: newActivityId(ctx.now),
    plant_id: input.plant_id,
    reporting_period: input.reporting_period,
    activity_type_id: type.id,
    scope: type.scope,
    quantity: input.quantity,
    unit: input.unit,
    normalized_quantity: calc.normalizedQuantity,
    emission_kg: calc.emissionKg,
    ...ef,
    evidence_ref: input.evidence_ref,
    verification: 'unverified',
    warnings,
    note: input.note,
    created_at: ctx.now,
    updated_at: ctx.now,
  });
  const audit = [
    makeAuditEntry({
      timestamp: ctx.now,
      actor: ctx.actor,
      plant_id: record.plant_id,
      entity_type: 'activity',
      entity_id: record.id,
      field_changed: '*create',
      old_value: null,
      new_value: `${record.quantity} ${record.unit} × ${record.ef_value} ${record.ef_unit} = ${record.emission_kg.toFixed(3)} kgCO2e [${record.ef_version_id}]`,
      reason: input.note || 'บันทึกข้อมูลกิจกรรมใหม่',
      evidence_ref: record.evidence_ref,
    }),
  ];
  return { ok: true, record, audit, warnings: issues.filter((i) => i.severity === 'warning') };
}

export function attachEvidence(
  record: ActivityRecord,
  evidenceRef: string,
  reason: string,
  actor: string,
  now: string,
): { record: ActivityRecord; audit: AuditEntry[] } {
  const ref = evidenceRef.trim();
  if (!ref) throw new RangeError('ต้องระบุเลขอ้างอิงหลักฐาน');
  const next: ActivityRecord = Object.freeze({ ...record, evidence_ref: ref, updated_at: now });
  return {
    record: next,
    audit: [
      makeAuditEntry({
        timestamp: now,
        actor,
        plant_id: record.plant_id,
        entity_type: 'activity',
        entity_id: record.id,
        field_changed: 'evidence_ref',
        old_value: record.evidence_ref,
        new_value: ref,
        reason: reason || 'แนบหลักฐาน',
        evidence_ref: ref,
      }),
    ],
  };
}

export function setVerification(
  record: ActivityRecord,
  status: ActivityRecord['verification'],
  reason: string,
  actor: string,
  now: string,
): { record: ActivityRecord; audit: AuditEntry[] } {
  if (status === 'verified' && !record.evidence_ref) throw new RangeError('ยืนยันข้อมูลไม่ได้จนกว่าจะแนบหลักฐาน');
  const next: ActivityRecord = Object.freeze({ ...record, verification: status, updated_at: now });
  return {
    record: next,
    audit: [
      makeAuditEntry({
        timestamp: now,
        actor,
        plant_id: record.plant_id,
        entity_type: 'activity',
        entity_id: record.id,
        field_changed: 'verification',
        old_value: record.verification,
        new_value: status,
        reason: reason || 'เปลี่ยนสถานะการตรวจสอบ',
        evidence_ref: record.evidence_ref,
      }),
    ],
  };
}
