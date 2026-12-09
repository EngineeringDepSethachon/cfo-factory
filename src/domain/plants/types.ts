export interface Plant {
  id: string;
  name: string;
  location: string;
  /** activity types expected every month — drives gap detection */
  expected_activity_types: readonly string[];
}

export interface PlantTarget {
  plant_id: string;
  fiscal_year: number;
  base_year: number;
  base_emission_kg: number;
  reduction_pct: number;
  note: string;
}

/** View selection: a single plant or the group roll-up. */
export type PlantScope = { kind: 'plant'; plantId: string } | { kind: 'group' };

export const GROUP_SCOPE: PlantScope = Object.freeze({ kind: 'group' });
