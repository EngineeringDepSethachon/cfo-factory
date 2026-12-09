/**
 * App store (single user). Holds persisted state and exposes intent-level actions that
 * delegate to domain services. Every mutation appends audit entries — never edits them.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loadState, saveState } from '../../adapters/localStore.ts';
import { ACTIVITY_TYPES, EF_VERSIONS, PLANTS, buildSeed } from '../../data/seed.ts';
import { attachEvidence, createActivity, setVerification, type CreateResult, type NewActivityInput } from '../../domain/activities/service.ts';
import type { ActivityRecord } from '../../domain/activities/types.ts';
import { appendAudit, type AuditLog } from '../../domain/audit/log.ts';
import type { PlantTarget } from '../../domain/plants/types.ts';

interface Data {
  actor: string;
  records: ActivityRecord[];
  audit: AuditLog;
  targets: PlantTarget[];
}

const DEFAULT_ACTOR = 'เจ้าหน้าที่ GHG';

function initial(): { data: Data; loadError: string | null } {
  try {
    const saved = loadState();
    if (saved) return { data: { actor: saved.actor, records: saved.records, audit: saved.audit, targets: saved.targets }, loadError: null };
  } catch (e) {
    return { data: { actor: DEFAULT_ACTOR, ...buildSeed(DEFAULT_ACTOR) }, loadError: (e as Error).message };
  }
  return { data: { actor: DEFAULT_ACTOR, ...buildSeed(DEFAULT_ACTOR) }, loadError: null };
}

interface Store extends Data {
  plants: typeof PLANTS;
  activityTypes: typeof ACTIVITY_TYPES;
  efVersions: typeof EF_VERSIONS;
  loadError: string | null;
  addActivity: (input: NewActivityInput) => CreateResult;
  linkEvidence: (recordId: string, ref: string, reason: string) => void;
  verify: (recordId: string, reason: string) => void;
  setActor: (name: string) => void;
  resetDemo: () => void;
}

const Ctx = createContext<Store | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [{ data, loadError }, setAll] = useState(initial);
  const setData = useCallback((fn: (d: Data) => Data) => setAll((s) => ({ ...s, data: fn(s.data) })), []);

  useEffect(() => {
    if (!loadError) saveState(data);
  }, [data, loadError]);

  const now = () => new Date().toISOString();

  const addActivity = useCallback(
    (input: NewActivityInput): CreateResult => {
      const res = createActivity(input, {
        activityTypes: ACTIVITY_TYPES,
        efVersions: EF_VERSIONS,
        existing: data.records,
        plantIds: new Set(PLANTS.map((p) => p.id)),
        actor: data.actor,
        now: now(),
      });
      if (res.ok) setData((d) => ({ ...d, records: [...d.records, res.record], audit: appendAudit(d.audit, res.audit) }));
      return res;
    },
    [data.records, data.actor, setData],
  );

  const replace = useCallback(
    (recordId: string, op: (r: ActivityRecord) => { record: ActivityRecord; audit: AuditLog }) =>
      setData((d) => {
        const r = d.records.find((x) => x.id === recordId);
        if (!r) return d;
        const out = op(r);
        return { ...d, records: d.records.map((x) => (x.id === recordId ? out.record : x)), audit: appendAudit(d.audit, out.audit) };
      }),
    [setData],
  );

  const store: Store = useMemo(
    () => ({
      ...data,
      plants: PLANTS,
      activityTypes: ACTIVITY_TYPES,
      efVersions: EF_VERSIONS,
      loadError,
      addActivity,
      linkEvidence: (id, ref, reason) => replace(id, (r) => attachEvidence(r, ref, reason, data.actor, now())),
      verify: (id, reason) => replace(id, (r) => setVerification(r, 'verified', reason, data.actor, now())),
      setActor: (name) => setData((d) => ({ ...d, actor: name.trim() || DEFAULT_ACTOR })),
      resetDemo: () => setAll({ data: { actor: data.actor, ...buildSeed(data.actor) }, loadError: null }),
    }),
    [data, loadError, addActivity, replace, setData],
  );

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useAppStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useAppStore must be used inside AppStoreProvider');
  return s;
}
