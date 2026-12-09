import { describe, expect, it } from 'vitest';
import { ACTIVITY_TYPES, EF_VERSIONS, PLANTS, buildSeed } from '../data/seed.ts';
import { attachEvidence, createActivity, setVerification } from './activities/service.ts';
import { appendAudit } from './audit/log.ts';
import { filterByPlantScope, PlantScopeError } from './plants/scope.ts';
import { buildPlantSummary } from './reports/summary.ts';

const seed = buildSeed('tester');
const today = new Date(2026, 11, 9);
const plantIds = new Set(PLANTS.map((p) => p.id));

describe('plant isolation', () => {
  it('single-plant scope never returns another plant', () => {
    const rows = filterByPlantScope(seed.records, PLANTS, { kind: 'plant', plantId: 'PLT-CBI' });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.plant_id === 'PLT-CBI')).toBe(true);
  });
  it('unknown plant throws rather than showing everything', () => {
    expect(() => filterByPlantScope(seed.records, PLANTS, { kind: 'plant', plantId: 'NOPE' })).toThrow(PlantScopeError);
  });
  it('group roll-up equals the sum of plants', () => {
    const args = { plants: PLANTS, activityTypes: ACTIVITY_TYPES, records: seed.records, targets: seed.targets, year: 2026, today };
    const g = buildPlantSummary({ ...args, scope: { kind: 'group' } });
    const a = buildPlantSummary({ ...args, scope: { kind: 'plant', plantId: 'PLT-CBI' } });
    const b = buildPlantSummary({ ...args, scope: { kind: 'plant', plantId: 'PLT-RYG' } });
    expect(g.ytdKg).toBeCloseTo(a.ytdKg + b.ytdKg, 6);
    expect(g.target!.targetKg).toBeCloseTo(a.target!.targetKg + b.target!.targetKg, 6);
    for (const s of [1, 2, 3] as const) expect(g.scopeTotals[s]).toBeCloseTo(a.scopeTotals[s] + b.scopeTotals[s], 6);
  });
});

describe('summary report', () => {
  const s = buildPlantSummary({ plants: PLANTS, activityTypes: ACTIVITY_TYPES, records: seed.records, targets: seed.targets, scope: { kind: 'group' }, year: 2026, today });
  it('scope totals add up to YTD and shares to 100%', () => {
    expect(s.scopeTotals[1] + s.scopeTotals[2] + s.scopeTotals[3]).toBeCloseTo(s.ytdKg, 6);
    expect(s.sources.reduce((x, r) => x + r.sharePct, 0)).toBeCloseTo(100, 6);
  });
  it('detects the seeded gaps (Sep water RYG, Nov CBI); open Dec is not a gap', () => {
    expect(s.months[8]!.status).toBe('partial');
    expect(s.months[10]!.status).toBe('partial');
    expect(s.months[11]!.status).toBe('open');
    expect(s.gapMonths).toBe(2);
    expect(s.completeMonths).toBe(9);
  });
  it('locks one EF version per seeded year', () => {
    expect(s.efVersionIds).toEqual(['EF-DEMO-2026.1']);
  });
});

describe('EF immutability & audit', () => {
  it('a new EF version does not change existing records', () => {
    const rec = seed.records.find((r) => r.reporting_period === '2025-06' && r.activity_type_id === 'elec_grid')!;
    const before = rec.emission_kg;
    const mutated = EF_VERSIONS.map((v) => ({ ...v, factors: v.factors.map((f) => ({ ...f, value: f.value * 2 })) }));
    expect(mutated.length).toBe(2);
    expect(rec.emission_kg).toBe(before);
    expect(rec.ef_version_id).toBe('EF-DEMO-2025.1');
    expect(Object.isFrozen(rec)).toBe(true);
  });
  it('create → evidence → verify writes an append-only trail', () => {
    const ctx = { activityTypes: ACTIVITY_TYPES, efVersions: EF_VERSIONS, existing: seed.records, plantIds, actor: 'tester', now: '2026-12-09T08:00:00.000Z' };
    const res = createActivity({ plant_id: 'PLT-RYG', reporting_period: '2026-12', activity_type_id: 'elec_grid', quantity: 2.6, unit: 'MWh', ef_version_id: 'EF-DEMO-2026.1', evidence_ref: null, note: '' }, ctx);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.record.normalized_quantity).toBe(2600);
    expect(res.warnings.some((w) => w.code === 'NO_EVIDENCE')).toBe(true);
    expect(() => setVerification(res.record, 'verified', '', 'tester', ctx.now)).toThrow();
    const ev = attachEvidence(res.record, 'PEA-12345', 'แนบบิล', 'tester', ctx.now);
    const ver = setVerification(ev.record, 'verified', 'ตรวจกับบิลแล้ว', 'tester', ctx.now);
    const log = appendAudit(appendAudit(appendAudit([], res.audit), ev.audit), ver.audit);
    expect(log.map((e) => e.field_changed)).toEqual(['*create', 'evidence_ref', 'verification']);
    expect(Object.isFrozen(log)).toBe(true);
    expect(log[1]!.old_value).toBeNull();
  });
  it('rejects negative and wrong-unit input', () => {
    const ctx = { activityTypes: ACTIVITY_TYPES, efVersions: EF_VERSIONS, existing: [], plantIds, actor: 't', now: '2026-12-09T00:00:00Z' };
    const base = { plant_id: 'PLT-CBI', reporting_period: '2026-12', activity_type_id: 'elec_grid', ef_version_id: 'EF-DEMO-2026.1', evidence_ref: null, note: '' };
    expect(createActivity({ ...base, quantity: -5, unit: 'kWh' }, ctx).ok).toBe(false);
    expect(createActivity({ ...base, quantity: 5, unit: 'L' }, ctx).ok).toBe(false);
    expect(createActivity({ ...base, plant_id: 'X', quantity: 5, unit: 'kWh' }, ctx).ok).toBe(false);
  });
});
