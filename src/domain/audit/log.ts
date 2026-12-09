/**
 * Append-only audit trail. Entries are frozen; the log is only ever extended via appendAudit.
 */

export interface AuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  plant_id: string;
  entity_type: 'activity' | 'target' | 'ef_version' | 'migration' | 'settings';
  entity_id: string;
  field_changed: string;
  old_value: string | null;
  new_value: string | null;
  reason: string;
  evidence_ref: string | null;
}

export type AuditLog = readonly AuditEntry[];

let seq = 0;
export function auditId(now: string): string {
  seq += 1;
  return `aud_${now.replace(/\D/g, '')}_${seq.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function makeAuditEntry(e: Omit<AuditEntry, 'id'>): AuditEntry {
  return Object.freeze({ ...e, id: auditId(e.timestamp) });
}

export function appendAudit(log: AuditLog, entries: readonly AuditEntry[]): AuditLog {
  return Object.freeze([...log, ...entries.map((x) => Object.freeze({ ...x }))]);
}

export function auditTrailFor(log: AuditLog, entityType: AuditEntry['entity_type'], entityIds: ReadonlySet<string>): AuditEntry[] {
  return log
    .filter((e) => e.entity_type === entityType && entityIds.has(e.entity_id))
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}
