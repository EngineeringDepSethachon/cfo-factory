/**
 * Plant Summary report — the single entry point the summary screen reads.
 * Filters by PlantScope internally (via domain/plants/scope) so callers cannot leak rows.
 */
import type { Scope } from '../../core/ef.ts';
import { pctChange, targetEmissionKg } from '../../core/formulas.ts';
import { monthsElapsed as elapsedFor, monthsOfYear, parsePeriod } from '../../core/period.ts';
import { convert, type Unit } from '../../core/units.ts';
import type { ActivityRecord, ActivityType } from '../activities/types.ts';
import { readinessOf, type Readiness } from '../audit/readiness.ts';
import { filterByPlantScope, plantsInScope } from '../plants/scope.ts';
import type { Plant, PlantScope, PlantTarget } from '../plants/types.ts';

export type MonthStatus = 'complete' | 'partial' | 'missing' | 'open' | 'future';

export interface MonthBucket {
  period: string;
  monthIndex: number; // 0–11
  byScope: Record<Scope, number>;
  totalKg: number;
  status: MonthStatus;
  missing: { plant_id: string; activity_type_id: string }[];
}

export interface SourceRow {
  activityTypeId: string;
  nameTh: string;
  scope: Scope;
  quantity: number;
  unit: Unit;
  emissionKg: number;
  sharePct: number;
  recordIds: string[];
  plantIds: string[];
  missingEvidence: number;
  unverified: number;
  flagged: number;
}

export interface TargetProgress {
  baseYear: number;
  baseKg: number;
  reductionPct: number;
  targetKg: number;
  remainingKg: number;
  usedPct: number;
  pacePct: number;
  onTrack: boolean;
  plantsWithoutTarget: string[];
}

export interface PlantSummary {
  year: number;
  monthsElapsed: number;
  ytdKg: number;
  comparable: { months: number; currentKg: number; priorKg: number; changePct: number | null };
  target: TargetProgress | null;
  months: MonthBucket[];
  scopeTotals: Record<Scope, number>;
  sources: SourceRow[];
  completeMonths: number;
  gapMonths: number;
  readiness: Readiness;
  efVersionIds: string[];
  recordCount: number;
}

const emptyScopes = (): Record<Scope, number> => ({ 1: 0, 2: 0, 3: 0 });

export interface SummaryInput {
  plants: readonly Plant[];
  activityTypes: readonly ActivityType[];
  records: readonly ActivityRecord[];
  targets: readonly PlantTarget[];
  scope: PlantScope;
  year: number;
  today: Date;
}

export function buildPlantSummary(input: SummaryInput): PlantSummary {
  const { activityTypes, year, today } = input;
  const plants = plantsInScope(input.plants, input.scope);
  const scoped = filterByPlantScope(input.records, input.plants, input.scope);
  const elapsed = elapsedFor(year, today);
  const inYear = scoped.filter((r) => parsePeriod(r.reporting_period).year === year);
  const ytdRecords = inYear.filter((r) => parsePeriod(r.reporting_period).month <= elapsed);

  // Monthly buckets + gap detection against each plant's expected meters.
  const months: MonthBucket[] = monthsOfYear(year).map((period, i) => {
    const rows = inYear.filter((r) => r.reporting_period === period);
    const byScope = emptyScopes();
    for (const r of rows) byScope[r.scope] += r.emission_kg;
    const missing: MonthBucket['missing'] = [];
    for (const p of plants) {
      for (const t of p.expected_activity_types) {
        if (!rows.some((r) => r.plant_id === p.id && r.activity_type_id === t)) missing.push({ plant_id: p.id, activity_type_id: t });
      }
    }
    const expectedCount = plants.reduce((s, p) => s + p.expected_activity_types.length, 0);
    const isOpenMonth = year === today.getFullYear() && i === today.getMonth();
    let status: MonthStatus;
    if (i + 1 > elapsed) status = rows.length ? 'partial' : 'future';
    else if (isOpenMonth && missing.length > 0) status = 'open'; // month not over — not a gap yet
    else if (missing.length === 0) status = 'complete';
    else if (missing.length === expectedCount && rows.length === 0) status = 'missing';
    else status = 'partial';
    return { period, monthIndex: i, byScope, totalKg: byScope[1] + byScope[2] + byScope[3], status, missing };
  });

  const ytdKg = ytdRecords.reduce((s, r) => s + r.emission_kg, 0);

  // Like-for-like comparison: only months complete this year, same months last year.
  const completeIdx = months.filter((m) => m.status === 'complete').map((m) => m.monthIndex + 1);
  const sumMonths = (y: number) =>
    scoped
      .filter((r) => {
        const p = parsePeriod(r.reporting_period);
        return p.year === y && completeIdx.includes(p.month);
      })
      .reduce((s, r) => s + r.emission_kg, 0);
  const currentKg = sumMonths(year);
  const priorKg = sumMonths(year - 1);

  // Targets: group target = sum of plant targets (never a separate number).
  const yearTargets = input.targets.filter((t) => t.fiscal_year === year && plants.some((p) => p.id === t.plant_id));
  let target: TargetProgress | null = null;
  if (yearTargets.length) {
    const baseKg = yearTargets.reduce((s, t) => s + t.base_emission_kg, 0);
    const targetKg = yearTargets.reduce((s, t) => s + targetEmissionKg(t.base_emission_kg, t.reduction_pct), 0);
    const baseYears = [...new Set(yearTargets.map((t) => t.base_year))];
    // pace counts closed months only (the running month has no bills yet)
    const closed = year === today.getFullYear() ? Math.max(0, elapsed - 1) : elapsed;
    const pacePct = (closed / 12) * 100;
    const usedPct = targetKg > 0 ? (ytdKg / targetKg) * 100 : 0;
    target = {
      baseYear: baseYears.length === 1 ? baseYears[0]! : Math.min(...baseYears),
      baseKg,
      reductionPct: baseKg > 0 ? (1 - targetKg / baseKg) * 100 : 0,
      targetKg,
      remainingKg: targetKg - ytdKg,
      usedPct,
      pacePct,
      onTrack: usedPct <= pacePct,
      plantsWithoutTarget: plants.filter((p) => !yearTargets.some((t) => t.plant_id === p.id)).map((p) => p.id),
    };
  }

  // Ranked sources (by activity type), quantities normalised to the type's default unit.
  const byType = new Map<string, SourceRow>();
  for (const r of ytdRecords) {
    const type = activityTypes.find((t) => t.id === r.activity_type_id);
    const unit = type?.defaultUnit ?? r.unit;
    const row =
      byType.get(r.activity_type_id) ??
      ({
        activityTypeId: r.activity_type_id,
        nameTh: type?.nameTh ?? r.activity_type_id,
        scope: r.scope,
        quantity: 0,
        unit,
        emissionKg: 0,
        sharePct: 0,
        recordIds: [],
        plantIds: [],
        missingEvidence: 0,
        unverified: 0,
        flagged: 0,
      } satisfies SourceRow);
    row.quantity += convert(r.quantity, r.unit, unit);
    row.emissionKg += r.emission_kg;
    row.recordIds.push(r.id);
    if (!row.plantIds.includes(r.plant_id)) row.plantIds.push(r.plant_id);
    if (!r.evidence_ref) row.missingEvidence += 1;
    if (r.verification !== 'verified') row.unverified += 1;
    if (r.warnings.length) row.flagged += 1;
    byType.set(r.activity_type_id, row);
  }
  const sources = [...byType.values()]
    .map((s) => ({ ...s, sharePct: ytdKg > 0 ? (s.emissionKg / ytdKg) * 100 : 0 }))
    .sort((a, b) => b.emissionKg - a.emissionKg);

  const scopeTotals = emptyScopes();
  for (const r of ytdRecords) scopeTotals[r.scope] += r.emission_kg;

  const elapsedMonths = months.filter((m) => m.status !== 'future' && m.status !== 'open');
  return {
    year,
    monthsElapsed: elapsed,
    ytdKg,
    comparable: { months: completeIdx.length, currentKg, priorKg, changePct: pctChange(priorKg, currentKg) },
    target,
    months,
    scopeTotals,
    sources,
    completeMonths: elapsedMonths.filter((m) => m.status === 'complete').length,
    gapMonths: elapsedMonths.filter((m) => m.status !== 'complete').length,
    readiness: readinessOf(ytdRecords),
    efVersionIds: [...new Set(inYear.map((r) => r.ef_version_id))].sort(),
    recordCount: ytdRecords.length,
  };
}
