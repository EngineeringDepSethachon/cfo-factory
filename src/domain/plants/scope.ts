/**
 * The ONLY place plant filtering happens. Reports and UI must call these helpers so a
 * single-plant view can never pick up another plant's rows.
 */
import type { Plant, PlantScope } from './types.ts';

export interface PlantScoped {
  plant_id: string;
}

export class PlantScopeError extends Error {}

/** Plant ids visible under a scope. Unknown plant id → error (never silently "all"). */
export function plantIdsInScope(plants: readonly Plant[], scope: PlantScope): Set<string> {
  if (scope.kind === 'group') return new Set(plants.map((p) => p.id));
  if (!plants.some((p) => p.id === scope.plantId)) {
    throw new PlantScopeError(`ไม่พบโรงงาน "${scope.plantId}"`);
  }
  return new Set([scope.plantId]);
}

export function filterByPlantScope<T extends PlantScoped>(items: readonly T[], plants: readonly Plant[], scope: PlantScope): T[] {
  const ids = plantIdsInScope(plants, scope);
  return items.filter((i) => ids.has(i.plant_id));
}

export function plantsInScope(plants: readonly Plant[], scope: PlantScope): Plant[] {
  const ids = plantIdsInScope(plants, scope);
  return plants.filter((p) => ids.has(p.id));
}

export function scopeLabel(plants: readonly Plant[], scope: PlantScope): string {
  if (scope.kind === 'group') return 'รวมทุกโรงงาน (Group Roll-up)';
  return plants.find((p) => p.id === scope.plantId)?.name ?? scope.plantId;
}
