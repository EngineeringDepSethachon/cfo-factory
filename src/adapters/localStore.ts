/**
 * Local-first persistence (browser localStorage) for the single-user stage.
 * The persisted envelope carries schemaVersion; a schema migration must be added
 * under domain/migrations before SCHEMA_VERSION is bumped.
 */
import type { ActivityRecord } from '../domain/activities/types.ts';
import type { AuditLog } from '../domain/audit/log.ts';
import type { PlantTarget } from '../domain/plants/types.ts';

export const SCHEMA_VERSION = 1;
const KEY = 'cfo-factory:v1';

export interface PersistedState {
  schemaVersion: number;
  actor: string;
  records: ActivityRecord[];
  audit: AuditLog;
  targets: PlantTarget[];
  savedAt: string;
}

export function loadState(storage: Storage = localStorage): PersistedState | null {
  const raw = storage.getItem(KEY);
  if (!raw) return null;
  const parsed = JSON.parse(raw) as PersistedState;
  if (parsed.schemaVersion !== SCHEMA_VERSION) {
    throw new Error(`ข้อมูลที่บันทึกไว้เป็น schema v${parsed.schemaVersion} แต่แอปต้องการ v${SCHEMA_VERSION} — ต้องรัน migration ก่อน`);
  }
  return parsed;
}

export function saveState(state: Omit<PersistedState, 'schemaVersion' | 'savedAt'>, storage: Storage = localStorage): void {
  const envelope: PersistedState = { ...state, schemaVersion: SCHEMA_VERSION, savedAt: new Date().toISOString() };
  storage.setItem(KEY, JSON.stringify(envelope));
}

/** Full JSON backup the officer can download before risky operations. */
export function exportBackup(state: Omit<PersistedState, 'schemaVersion' | 'savedAt'>): Blob {
  const envelope: PersistedState = { ...state, schemaVersion: SCHEMA_VERSION, savedAt: new Date().toISOString() };
  return new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' });
}
