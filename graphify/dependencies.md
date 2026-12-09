# Dependencies & Impact — CFO Factory WebApp

> อัปเดตล่าสุด: 2026-12-09 · Slice 1 (Foundation + Plant Summary)
> ตรวจความถูกต้องด้วย `npm run graph:check` · sync ด้วย `node scripts/graph-check.mjs --write`
> AST graph อัตโนมัติ: `graphify-out/` (สร้างด้วย `graphify update .`)

## ชั้นสถาปัตยกรรม (ลูกศร = import ได้)

```text
main.tsx ─▶ ui ─┬─▶ domain ─▶ core
                ├─▶ core (period/units, type-only ef)
                ├─▶ motion
                └─▶ ui/state ─▶ data, adapters ─▶ domain, core
```

- `core/` — pure function ไม่มี side effect, import ได้แค่ core
- `domain/` — กฎธุรกิจ CFO, import ได้ core + domain
- `ui/features/*` — ห้าม import `data/` หรือ `adapters/` ตรง (ต้องผ่าน `ui/state/AppStore`)
- `ui/*` — ห้าม import `core/formulas.ts`, `core/validation.ts`; `core/ef.ts` ได้เฉพาะ `import type`
- ห้ามมี `.plant_id ===` ในไฟล์ UI (การกรองโรงงานอยู่ที่ domain เท่านั้น)

## Typed edges ที่สำคัญ

| From | Relation | To | ความหมาย |
|---|---|---|---|
| `domain/activities/service.ts` | CALCULATES_WITH | `core/formulas.ts`, `core/ef.ts` | คำนวณ + snapshot EF ตอนสร้าง record |
| `domain/reports/summary.ts` | CALCULATES_WITH | `core/formulas.ts` | เป้าหมาย / % เปลี่ยนแปลง |
| `domain/reports/summary.ts` | SCOPED_BY_PLANT | `domain/plants/scope.ts` | ทุกตัวเลขในหน้าสรุปผ่าน filter โรงงาน |
| `ui/.../PlantSummaryScreen.tsx` | SCOPED_BY_PLANT | `domain/plants/scope.ts` | label มุมมอง |
| `ui/.../PlantSummaryScreen.tsx` และ components | EXPORTS_REPORT | `domain/reports/summary.ts` | แสดงผลรายงาน PlantSummary |
| — | MIGRATES_SCHEMA | — | ยังไม่มี (schema v1) |

## Impact map — ถ้าแก้ไฟล์นี้ ต้องตรวจอะไร

| แก้ไฟล์ | กระทบปลายทาง | ต้องตรวจ |
|---|---|---|
| `core/units.ts` | formulas, validation, activities/service, reports/summary, QuickEntryPanel | test แปลงหน่วย, ยอดรวม top sources |
| `core/ef.ts` | activities/service, seed | **ห้ามเปลี่ยนรูป EfSnapshot** โดยไม่มี schema migration (record ที่บันทึกแล้วมี field เหล่านี้) |
| `core/formulas.ts` | activities/service, reports/summary | record เก่าไม่คำนวณใหม่ — เปลี่ยนสูตรมีผลกับ record ใหม่เท่านั้น |
| `domain/activities/types.ts` | ทุกชั้น + localStore | เพิ่ม/ลบ field = bump `SCHEMA_VERSION` + migration |
| `domain/plants/scope.ts` | reports/summary, PlantSummaryScreen | test "group = ผลรวมรายโรงงาน", "plant ไม่รู้จัก = error" |
| `domain/reports/summary.ts` | หน้าสรุปทั้งหมด (YtdPanel, Chart, TopSources, Screen) | test summary, gap detection, like-for-like |
| `domain/audit/log.ts` | activities/service, AppStore, inspector | ต้องคง append-only + frozen |
| `adapters/localStore.ts` | AppStore | schemaVersion; ข้อมูลผู้ใช้จริงใน localStorage |
| `ui/primitives/*` | ทุก feature | motion + reduced motion, สถานะต้องมี glyph + ข้อความ |

## Node inventory (26)

- **formula (5):** core/units, core/ef, core/formulas, core/validation, core/period
- **domain_service (7):** plants/types, plants/scope, activities/types, activities/service, audit/log, audit/readiness, reports/summary
- **adapter (2):** adapters/localStore, data/seed
- **store (1):** ui/state/AppStore
- **screen (1):** plant-summary/PlantSummaryScreen
- **component (10):** ContextBar, YtdPanel, MonthlyScopeChart, TopSourcesTable, SourceInspector, QuickEntryPanel, primitives, tokens/format, motion/springs, main
- **migration (0):** — (Slice ถัดไป)
