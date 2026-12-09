/**
 * Emission Factor (EF) versioning & resolution.
 * An EF version is immutable once published. Calculations copy an EfSnapshot into the
 * record, so publishing a newer version never changes historical results.
 */
import type { Unit } from './units.ts';

export type Scope = 1 | 2 | 3;

export interface EmissionFactor {
  activityTypeId: string;
  /** kgCO2e per 1 `perUnit` of activity */
  value: number;
  /** unit of the emission side, always kgCO2e here */
  unit: 'kgCO2e';
  /** activity unit the factor is expressed per (e.g. kWh, L) */
  perUnit: Unit;
  source: string;
}

export interface EfVersion {
  id: string;
  label: string;
  publishedAt: string;
  factors: readonly EmissionFactor[];
}

/** Values frozen into an activity record at calculation time. */
export interface EfSnapshot {
  ef_version_id: string;
  ef_value: number;
  ef_unit: string; // e.g. "kgCO2e/kWh"
  ef_per_unit: Unit;
  ef_source: string;
}

export class EfResolutionError extends Error {}

export function resolveEf(versions: readonly EfVersion[], efVersionId: string, activityTypeId: string): EfSnapshot {
  const version = versions.find((v) => v.id === efVersionId);
  if (!version) throw new EfResolutionError(`ไม่พบ EF version "${efVersionId}"`);
  const factor = version.factors.find((f) => f.activityTypeId === activityTypeId);
  if (!factor) throw new EfResolutionError(`EF version "${efVersionId}" ไม่มีค่าสำหรับกิจกรรม "${activityTypeId}"`);
  return Object.freeze({
    ef_version_id: version.id,
    ef_value: factor.value,
    ef_unit: `${factor.unit}/${factor.perUnit}`,
    ef_per_unit: factor.perUnit,
    ef_source: factor.source,
  });
}

/** Latest published version — used only as the default for NEW records. */
export function latestEfVersion(versions: readonly EfVersion[]): EfVersion | undefined {
  return [...versions].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))[0];
}
