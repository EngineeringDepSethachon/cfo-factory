# CLAUDE.md — CFO Factory WebApp (Autonomous Engineer Loop)

เว็บแอปคำนวณ **คาร์บอนฟุตพริ้นท์ขององค์กร (CFO)** สำหรับโรงงานอุตสาหกรรม
**ภาษาหลักของระบบ = ภาษาไทย** (UI, ข้อความแจ้งเตือน, รายงาน, สรุปท้ายรอบ) — ศัพท์เทคนิค/หน่วยใช้อังกฤษได้ (Scope 1, kgCO2e, EF)

## 0. ขอบเขตปัจจุบัน (Scale Stage 1)

- ผู้ใช้ **คนเดียว**: เจ้าหน้าที่ก๊าซเรือนกระจกขององค์กร (GHG Officer) — ไม่มีระบบ login / RBAC / multi-user ในระยะนี้
- `actor` ใน audit log = โปรไฟล์ผู้ใช้เดียวที่ตั้งค่าในแอป (เก็บชื่อจริงไว้เพื่อ audit trail)
- ยังต้องรองรับ **หลายโรงงาน (multi-plant)** ภายในองค์กรเดียว + มุมมอง Group Roll-up
- เก็บข้อมูลแบบ local-first ผ่าน `src/adapters/` (เปลี่ยนเป็น DB/เซิร์ฟเวอร์ภายหลังได้โดยไม่แตะ domain)
- ห้ามออกแบบเกินขนาด (no premature multi-tenant/auth) แต่ห้ามตัดสิ่งที่ทำให้ข้อมูลไม่ผ่าน audit

ลำดับความสำคัญ:
1. UX หน้างานที่กรอกเร็ว คลิกน้อย แจ้งเตือนช่องว่าง/ความผิดปกติอัจฉริยะ
2. ความน่าเชื่อถือระดับ audit (EF snapshot ไม่เปลี่ยนย้อนหลัง, audit trail ครบ, แยก Scope 1/2/3, สอดคล้อง TGO CFO / ISO 14064-1 / GHG Protocol)
3. แยกข้อมูลรายโรงงานอย่างปลอดภัย + migration ที่มี version (dry-run/rollback, นำเข้า Excel/CSV เดิม)
4. UI แบบ Precision Industrial Editorial + Silicon Valley Motion (ไม่ซ้ำซาก)
5. สถาปัตยกรรมติดตามด้วย Graphify

---

## 1. Execution Mode

ทุกครั้งที่สั่งสร้าง/ขยาย/refactor/แก้ไข:
- ทำ **ทีละ vertical slice** (เว้นแต่สั่งหลาย slice)
- ทำ **3-Role Loop ตามลำดับ**:
  1. **INNOVATION AGENT** — ออกแบบ workflow ที่ลื่นที่สุดและสเปก UI/motion
  2. **BUILDER AGENT** — เขียน domain logic, การแยกโรงงาน, migration, การคำนวณ/รายงาน CFO, UI และอัปเดต `graphify/`
  3. **AUDITOR AGENT** — ตรวจงานตัวเอง: ความถูกต้องข้อมูล, การรั่วข้ามโรงงาน, migration, การคำนวณ/รายงาน, UI cliché — แก้ `BLOCKER` ให้หมดก่อนจบรอบ
- อัปเดต `loops/state.json` (iteration, slice ที่เสร็จ, audit findings ที่ค้าง, next slice)
- ก่อนจบรอบต้องผ่าน: `npm run typecheck`, `npm test`, `npm run graph:check`

---

## 2. Domain & Compliance

### Multi-Plant
- ทุก activity record, target, migration batch, report ต้องมี `plant_id`, `reporting_period` (`YYYY-MM` หรือปีงบ), `ef_version_id`
- สลับ "โรงงานเดียว" ↔ "Group Roll-up" ได้โดยไม่ปนเป้าหมาย/มิเตอร์ระหว่างโรงงาน (Group target = ผลรวมเป้ารายโรงงาน ไม่ใช่เป้าแยก)
- การกรองตามโรงงานต้องผ่าน `src/domain/plants/scope.ts` เท่านั้น

### Auditability & Calculation Integrity
- **ห้าม** เปลี่ยนผลคำนวณย้อนหลังเมื่อมี EF ฉบับใหม่ — lock `ef_version_id` และ snapshot `ef_value`, `ef_unit`, `ef_source` ไว้ใน record ตอนคำนวณ
- `audit_log` แบบ append-only: `timestamp`, `actor`, `plant_id`, `entity_type`, `entity_id`, `field_changed`, `old_value`, `new_value`, `reason`, `evidence_ref`
- แปลงหน่วยด้วย factor ที่ประกาศชัดเจน (`kWh`, `MWh`, `kg`, `t`, `L`, `m3`, `kgCO2e`, `tCO2e`) และตรวจค่าติดลบ/เป็นไปไม่ได้/กระโดด (±20% เทียบ baseline ของโรงงาน)
- รายงานแยก **Scope 1 (Direct)**, **Scope 2 (Energy Indirect)**, **Scope 3 (Other Indirect)** พร้อมยอดกิจกรรม, อ้างอิง EF, หมายเหตุวิธีการ, สถานะความพร้อม audit (บิล/หลักฐานที่ขาด)
- ค่า EF ใน seed เป็น **ค่าตัวอย่าง** — ต้องตรวจกับตาราง EF ของ TGO ฉบับล่าสุดก่อนใช้จริง

### Migration Safety
- แยก **Schema Migration** กับ **Data/Legacy Excel Migration**
- ทุก migration ต้องมี `dryRun`, รายงานตรวจสอบ (error vs warning), backup/snapshot ก่อน apply และวิธี rollback ที่เขียนไว้

---

## 3. UI/UX & Motion

### Visual Identity
- Light (Editorial): canvas `#F6F5F1`, surface `#EFECE6`, hairline `1px solid #E2DFD7`, ink `#181A1D`, muted `#5A606A`
- Dark (Control): canvas `#141618`, surface `#1B1E22`, hairline `1px solid #2A2F36`, ink `#ECEEF2`, muted `#9AA2B0`
- สถานะ: forest/emerald (`#1F6E58` / `#34B38A`) = verified/on-track; terracotta/amber (`#C85A32` / `#E07A4F`) = anomaly/ขาดหลักฐาน — **สีสถานะสงวนไว้ ห้ามใช้เป็นสี series** และต้องมีไอคอน/ข้อความประกอบเสมอ
- สี Scope (ผ่าน CVD validator แล้ว): Light `#1D6FA5 / #D08A1E / #B04E7A`, Dark `#3F8FC6 / #C98A2A / #C06A95`
- ฟอนต์: IBM Plex Sans Thai + IBM Plex Mono; `font-variant-numeric: tabular-nums` กับตัวเลขทุกจุด

### ห้ามเด็ดขาด
- gradient ม่วง/น้ำเงิน/indigo แบบ AI
- การ์ด KPI กลมๆ 3–4 ใบพร้อมไอคอนวงกลมพาสเทลเรียงด้านบน
- pie/donut สีรุ้ง หรือของตกแต่งที่บังสถานะ audit
- ปุ่ม help ลอยมุมจอทับตาราง / modal ซ้อน ในที่ที่ควรเป็น slide-over inspector
- ฟอร์มยักษ์ 20 ช่อง เมื่อ inline edit / quick-add row / import mapping เร็วกว่า

### หน้าสรุป CFO (`src/ui/features/plant-summary`)
1. Top Context Bar: เลือกโรงงาน (+ Group Roll-up), ปีรายงาน, badge EF version ที่ lock, ปุ่มเพิ่มบิล/มิเตอร์, ปุ่ม migration/รายงาน
2. Summary Band แบบไม่สมมาตร: ซ้าย ~38% (YTD tCO2e/kgCO2e, เทียบปีก่อน, โควตาคงเหลือ, progress bar เป้าหมาย) / ขวา ~62% (กราฟรายเดือน ม.ค.–ธ.ค. แยก Scope, ไฮไลต์เดือนที่ยังไม่บันทึก, hover/click scrub)
3. Connected Spec Strip: แถบเดียวคั่นด้วยเส้น 1px — เป้าหมาย / เดือนที่บันทึก / แหล่งปล่อยสูงสุด / ความพร้อม audit
4. ตารางแหล่งปล่อยสูงสุด → คลิกแถวเปิด Slide-over Inspector (สูตร, แหล่ง EF, หลักฐาน, audit trail)

### Motion
- micro-interaction 150–280ms; spring `stiffness: 380, damping: 32, mass: 0.9` สำหรับ drawer/tab/indicator
- ไม่เด้งยืด; เคารพ `prefers-reduced-motion: reduce` เสมอ (presets อยู่ที่ `src/motion/`)

---

## 4. Graphify

มี 2 ชั้น:
- **`graphify/` (curated, ต้องดูแลเอง)** — สถาปัตยกรรมระดับโดเมน
  - `graph.json`: nodes (`screen | component | domain_service | formula | migration | store | adapter`) + edges (`DEPENDS_ON | CALCULATES_WITH | MIGRATES_SCHEMA | SCOPED_BY_PLANT | EXPORTS_REPORT`)
  - `dependencies.md`: สรุป dependency & impact ที่คนอ่านได้ อัปเดตทุก slice
  - `rules.json`: กฎขอบเขต (เช่น UI ห้ามคำนวณ EF เอง)
- **`graphify-out/` (สร้างอัตโนมัติด้วย skill graphify)** — AST knowledge graph ของโค้ดจริง ใช้ query (`graphify query`, `explain`, `path`) ห้ามแก้มือ

กฎ:
1. ก่อนแก้โมดูลเดิม: อ่าน `graphify/dependencies.md` + `graphify/graph.json` (และ query `graphify-out/` ถ้ามี) เพื่อดู consumer ปลายทาง โดยเฉพาะ report / migration / มุมมองแยกโรงงาน
2. เพิ่ม/เปลี่ยนชื่อ/ย้าย/เปลี่ยน dependency ของไฟล์ → อัปเดต `graphify/graph.json` + `dependencies.md` ใน **รอบเดียวกัน** แล้วรัน `npm run graph:check` (ตรวจว่าทุกไฟล์ใน src มี node, import จริงตรงกับ edge, ไม่มี cycle, ไม่ละเมิด rules.json)
3. หลังจบ slice รัน `graphify update .` เพื่อรีเฟรช `graphify-out/`
4. ห้าม circular dependency และห้ามข้ามขอบเขต `src/core/` และ `src/domain/` ตาม `rules.json`

---

## 5. Directory Layout

```text
├── CLAUDE.md
├── graphify/            # curated architecture graph
├── graphify-out/        # auto-generated by graphify skill
├── loops/state.json
├── scripts/graph-check.mjs
└── src/
    ├── core/            # สูตร CFO ล้วน, แปลงหน่วย, EF resolver (ไม่มี side effect)
    ├── domain/
    │   ├── plants/      # โรงงาน, scope filter, group roll-up
    │   ├── activities/  # activity record, anomaly, ผูกหลักฐาน
    │   ├── migrations/  # schema & legacy Excel/CSV (dry-run/rollback)
    │   ├── reports/     # รวม Scope 1-2-3, รายเดือน, export
    │   └── audit/       # append-only audit trail, readiness
    ├── data/            # seed / ตาราง EF ตัวอย่าง
    ├── motion/          # spring presets, reduced-motion
    ├── ui/
    │   ├── tokens/  primitives/
    │   └── features/ plant-summary/ data-entry/ migrations/ reports/
    └── adapters/        # persistence, CSV/XLSX parser, exporter
```

---

## 6. Output Format ท้ายทุกรอบ (ภาษาไทย)

1. **Slice & Scope** — ฟีเจอร์ที่ทำ และไฟล์ที่สร้าง/แก้
2. **Innovation & UX/Motion** — จุดที่ทำให้กรอกง่ายขึ้น รายละเอียด UI และ motion
3. **Builder & Graphify** — โครงสร้างข้อมูล การแยก Plant / Migration / การคำนวณ และ Node/Edge ที่อัปเดต
4. **Auditor Findings** — รายการตรวจ (`PASS` / `FIXED`) จุดเสี่ยงที่ยังต้องระวัง และ **Next Slice**

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, use the graph before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. Use `graphify query "<question>"` for a broad question about how a feature spans files. Read raw files only for the lines these commands point to. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
