/**
 * DEMO seed data. EF values are SAMPLE values for development only —
 * verify against the latest TGO Emission Factor table before real reporting.
 */
import type { EfVersion } from '../core/ef.ts';
import { toPeriod } from '../core/period.ts';
import { createActivity } from '../domain/activities/service.ts';
import type { ActivityRecord, ActivityType } from '../domain/activities/types.ts';
import { appendAudit, type AuditLog } from '../domain/audit/log.ts';
import type { Plant, PlantTarget } from '../domain/plants/types.ts';

export const SEED_SOURCE_NOTE = 'ค่าตัวอย่างเพื่อการพัฒนา — ต้องตรวจสอบกับตาราง EF ของ TGO ฉบับล่าสุดก่อนใช้งานจริง';

export const ACTIVITY_TYPES: readonly ActivityType[] = [
  { id: 'elec_grid', nameTh: 'ไฟฟ้าจากระบบสายส่ง (PEA/MEA)', scope: 2, category: 'พลังงานไฟฟ้า', defaultUnit: 'kWh', allowedUnits: ['kWh', 'MWh'], evidenceHintTh: 'บิลค่าไฟฟ้า' },
  { id: 'diesel_stationary', nameTh: 'น้ำมันดีเซล (เครื่องกำเนิดไฟฟ้า/หม้อไอน้ำ)', scope: 1, category: 'การเผาไหม้อยู่กับที่', defaultUnit: 'L', allowedUnits: ['L', 'm3'], evidenceHintTh: 'ใบเสร็จ/ใบรับน้ำมัน' },
  { id: 'lpg', nameTh: 'ก๊าซ LPG (เตา/หม้อไอน้ำ)', scope: 1, category: 'การเผาไหม้อยู่กับที่', defaultUnit: 'kg', allowedUnits: ['kg', 't'], evidenceHintTh: 'ใบส่งสินค้า LPG' },
  { id: 'diesel_mobile', nameTh: 'น้ำมันดีเซล (รถยก/รถขนส่งของโรงงาน)', scope: 1, category: 'การเผาไหม้เคลื่อนที่', defaultUnit: 'L', allowedUnits: ['L'], evidenceHintTh: 'บันทึกการเติมน้ำมัน/Fleet card' },
  { id: 'refrigerant_r32', nameTh: 'สารทำความเย็น R-32 (เติม)', scope: 1, category: 'การรั่วไหล', defaultUnit: 'kg', allowedUnits: ['kg'], evidenceHintTh: 'ใบงานซ่อมบำรุงแอร์' },
  { id: 'water_supply', nameTh: 'น้ำประปา', scope: 3, category: 'สินค้าและบริการที่ซื้อ', defaultUnit: 'm3', allowedUnits: ['m3', 'L'], evidenceHintTh: 'บิลค่าน้ำ' },
  { id: 'waste_landfill', nameTh: 'ขยะทั่วไปฝังกลบ', scope: 3, category: 'ของเสียจากการดำเนินงาน', defaultUnit: 'kg', allowedUnits: ['kg', 't'], evidenceHintTh: 'ใบชั่งน้ำหนัก/Manifest' },
];

const factors = (grid: number, diesel: number) => [
  { activityTypeId: 'elec_grid', value: grid, unit: 'kgCO2e' as const, perUnit: 'kWh' as const, source: `Grid mix (ตัวอย่าง) — ${SEED_SOURCE_NOTE}` },
  { activityTypeId: 'diesel_stationary', value: diesel, unit: 'kgCO2e' as const, perUnit: 'L' as const, source: `Stationary combustion diesel (ตัวอย่าง) — ${SEED_SOURCE_NOTE}` },
  { activityTypeId: 'lpg', value: 3.1133, unit: 'kgCO2e' as const, perUnit: 'kg' as const, source: `LPG combustion (ตัวอย่าง) — ${SEED_SOURCE_NOTE}` },
  { activityTypeId: 'diesel_mobile', value: 2.7446, unit: 'kgCO2e' as const, perUnit: 'L' as const, source: `Mobile combustion diesel (ตัวอย่าง) — ${SEED_SOURCE_NOTE}` },
  { activityTypeId: 'refrigerant_r32', value: 677, unit: 'kgCO2e' as const, perUnit: 'kg' as const, source: `GWP R-32 (IPCC AR5, ตัวอย่าง) — ${SEED_SOURCE_NOTE}` },
  { activityTypeId: 'water_supply', value: 0.541, unit: 'kgCO2e' as const, perUnit: 'm3' as const, source: `Tap water (ตัวอย่าง) — ${SEED_SOURCE_NOTE}` },
  { activityTypeId: 'waste_landfill', value: 0.7933, unit: 'kgCO2e' as const, perUnit: 'kg' as const, source: `Landfill general waste (ตัวอย่าง) — ${SEED_SOURCE_NOTE}` },
];

export const EF_VERSIONS: readonly EfVersion[] = [
  { id: 'EF-DEMO-2025.1', label: 'EF ตัวอย่าง 2025.1', publishedAt: '2025-01-15', factors: factors(0.4999, 2.7078) },
  { id: 'EF-DEMO-2026.1', label: 'EF ตัวอย่าง 2026.1', publishedAt: '2026-01-20', factors: factors(0.4917, 2.7078) },
];

export const PLANTS: readonly Plant[] = [
  { id: 'PLT-CBI', name: 'โรงงานชลบุรี', location: 'นิคมอมตะซิตี้ ชลบุรี', expected_activity_types: ['elec_grid', 'diesel_stationary', 'lpg', 'diesel_mobile', 'water_supply', 'waste_landfill'] },
  { id: 'PLT-RYG', name: 'โรงงานระยอง', location: 'นิคมมาบตาพุด ระยอง', expected_activity_types: ['elec_grid', 'diesel_stationary', 'diesel_mobile', 'water_supply', 'waste_landfill'] },
];

/** Monthly base quantities per plant (default units). */
const BASE: Record<string, Record<string, number>> = {
  'PLT-CBI': { elec_grid: 412000, diesel_stationary: 3800, lpg: 5200, diesel_mobile: 2100, water_supply: 6400, waste_landfill: 18500 },
  'PLT-RYG': { elec_grid: 268000, diesel_stationary: 6100, diesel_mobile: 3400, water_supply: 4100, waste_landfill: 11200 },
};

const UNIT_OF: Record<string, ActivityType['defaultUnit']> = Object.fromEntries(ACTIVITY_TYPES.map((t) => [t.id, t.defaultUnit]));

function lcg(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export interface SeedState {
  records: ActivityRecord[];
  audit: AuditLog;
  targets: PlantTarget[];
}

export function buildSeed(actor: string): SeedState {
  const rand = lcg(20260101);
  let records: ActivityRecord[] = [];
  let audit: AuditLog = [];
  const plantIds = new Set(PLANTS.map((p) => p.id));

  const add = (plantId: string, period: string, typeId: string, qty: number, efId: string, evidence: string | null, verified: boolean) => {
    const res = createActivity(
      { plant_id: plantId, reporting_period: period, activity_type_id: typeId, quantity: Math.round(qty), unit: UNIT_OF[typeId]!, ef_version_id: efId, evidence_ref: evidence, note: 'ข้อมูลตัวอย่าง (seed)' },
      { activityTypes: ACTIVITY_TYPES, efVersions: EF_VERSIONS, existing: records, plantIds, actor, now: `${period}-28T09:00:00.000Z` },
    );
    if (!res.ok) throw new Error(`seed failed: ${res.errors.map((e) => e.messageTh).join(', ')}`);
    const rec = verified ? Object.freeze({ ...res.record, verification: 'verified' as const }) : res.record;
    records = [...records, rec];
    audit = appendAudit(audit, res.audit);
  };

  for (const year of [2025, 2026]) {
    const efId = year === 2025 ? 'EF-DEMO-2025.1' : 'EF-DEMO-2026.1';
    const lastMonth = year === 2025 ? 12 : 11; // Dec 2026 bills not issued yet
    const trend = year === 2025 ? 1 : 0.955;
    for (let m = 1; m <= lastMonth; m++) {
      const season = 1 + 0.08 * Math.sin(((m - 3) / 12) * Math.PI * 2); // hot season peak
      for (const plant of PLANTS) {
        for (const typeId of plant.expected_activity_types) {
          // deliberate gaps for the demo
          if (year === 2026 && plant.id === 'PLT-RYG' && typeId === 'water_supply' && m === 9) continue;
          if (year === 2026 && plant.id === 'PLT-CBI' && m === 11 && (typeId === 'waste_landfill' || typeId === 'lpg')) continue;
          let qty = BASE[plant.id]![typeId]! * trend * (typeId === 'elec_grid' ? season : 1) * (0.94 + rand() * 0.1);
          if (year === 2026 && plant.id === 'PLT-CBI' && typeId === 'elec_grid' && m === 8) qty *= 1.31; // spike demo
          const period = toPeriod(year, m);
          const hasEvidence = year === 2025 || m < 9 || rand() > 0.45;
          const evidence = hasEvidence ? `${typeId.toUpperCase()}-${plant.id.slice(4)}-${period.replace('-', '')}` : null;
          add(plant.id, period, typeId, qty, efId, evidence, hasEvidence && (year === 2025 || m < 10));
        }
      }
      if (year === 2026 && (m === 4 || m === 10)) add('PLT-CBI', toPeriod(year, m), 'refrigerant_r32', m === 4 ? 6 : 4, efId, m === 4 ? 'MA-AC-2604' : null, m === 4);
    }
  }

  const baseOf = (plantId: string) =>
    records.filter((r) => r.plant_id === plantId && r.reporting_period.startsWith('2025')).reduce((s, r) => s + r.emission_kg, 0);
  const targets: PlantTarget[] = PLANTS.map((p) => ({
    plant_id: p.id,
    fiscal_year: 2026,
    base_year: 2025,
    base_emission_kg: Math.round(baseOf(p.id)),
    reduction_pct: p.id === 'PLT-CBI' ? 5 : 4,
    note: 'เป้าหมายลดเทียบปีฐาน 2025',
  }));
  return { records, audit, targets };
}
