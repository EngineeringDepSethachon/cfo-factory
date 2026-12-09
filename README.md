# CFO Factory — เว็บแอปคาร์บอนฟุตพริ้นท์องค์กรสำหรับโรงงาน

เว็บแอปสำหรับ **เจ้าหน้าที่ก๊าซเรือนกระจก (GHG Officer)** ใช้เก็บข้อมูลกิจกรรมรายเดือนของโรงงาน
คำนวณการปล่อยก๊าซเรือนกระจกแยก **Scope 1 / 2 / 3** ติดตามเป้าหมายการลด และเตรียมข้อมูลให้พร้อมสำหรับการทวนสอบ
ตามแนวทาง **TGO CFO / ISO 14064-1 / GHG Protocol**

![หน้าสรุป CFO — โหมดสว่าง](docs/screenshots/summary-light.png)

<details>
<summary>โหมดมืด (Control mode)</summary>

![หน้าสรุป CFO — โหมดมืด](docs/screenshots/summary-dark.png)

</details>

> ข้อมูลโรงงานและค่า Emission Factor ในโปรเจกต์นี้เป็น **ข้อมูลตัวอย่างทั้งหมด** — ก่อนใช้งานจริงต้องเทียบค่า EF กับตารางของ TGO ฉบับล่าสุด

## ทำอะไรได้บ้าง

- **หน้าสรุปผู้บริหาร + หน้างานในจอเดียว**
  - YTD (tCO2e / kgCO2e)
  - เทียบกับปีก่อนแบบ like-for-like
  - โควตาคงเหลือและ progress เทียบแผน
- **กราฟรายเดือน ม.ค.–ธ.ค. แยก Scope**
  - ไฮไลต์เดือนที่ข้อมูลไม่ครบ พร้อมบอกว่าขาดอะไร โรงงานไหน
  - กดเดือนนั้นเพื่อกรอกข้อมูลได้ทันที
- **กรอกบิล/มิเตอร์แบบตาราง**
  - รายการที่ยังขาดขึ้นก่อน กด Enter ไปช่องถัดไป
  - เตือนค่าผิดปกติ (±20% เทียบค่าฐานของโรงงาน) และการไม่แนบหลักฐานทันทีขณะพิมพ์
- **Slide-over Inspector** ของแต่ละแหล่งปล่อย
  - สูตรคำนวณ แหล่ง EF และรายการรายเดือน
  - แนบหลักฐาน / ยืนยันข้อมูล และดู audit trail
- **หลายโรงงาน + Group Roll-up**
  - ดูรายโรงงานหรือรวมทั้งกลุ่ม ข้อมูลไม่ปนกัน
  - เป้ากลุ่ม = ผลรวมเป้ารายโรงงาน

## หลักการที่ระบบยึด (Audit-grade)

| หลักการ | วิธีทำในโค้ด |
|---|---|
| EF ใหม่ไม่เปลี่ยนผลย้อนหลัง | ทุก record เก็บ snapshot `ef_version_id`, `ef_value`, `ef_unit`, `ef_source` ไว้ตอนบันทึก |
| ทุกการเปลี่ยนแปลงตรวจย้อนได้ | `audit_log` แบบ append-only (frozen) ระบุผู้ทำ ค่าเดิม ค่าใหม่ เหตุผล และหลักฐาน |
| ยืนยันข้อมูลต้องมีหลักฐาน | สถานะ `verified` ตั้งไม่ได้ถ้ายังไม่แนบเลขที่เอกสาร |
| ข้อมูลไม่รั่วข้ามโรงงาน | การกรองตามโรงงานอยู่ใน `src/domain/plants/scope.ts` ที่เดียว และมี rule ห้าม UI กรองเอง |
| หน่วยถูกต้อง | แปลงหน่วยด้วย factor ที่ประกาศชัด ห้ามแปลงข้ามมิติ (เช่น kWh → kg) |

## สถาปัตยกรรม

```text
src/
├── core/       สูตร CFO ล้วน: หน่วย, EF snapshot, สูตร, ตรวจค่า, งวด
├── domain/     plants · activities · audit · reports (กฎธุรกิจ)
├── adapters/   persistence (local-first, มี schemaVersion)
├── motion/     spring presets + reduced-motion
└── ui/         tokens · primitives · features/plant-summary · features/data-entry
```

- **Graphify** — กราฟสถาปัตยกรรมใน [`graphify/`](graphify/) มี node/edge แบบมีชนิด (`CALCULATES_WITH`, `SCOPED_BY_PLANT`, `EXPORTS_REPORT`, …) และกฎขอบเขตใน [`rules.json`](graphify/rules.json)
  - `npm run graph:check` ตรวจว่ากราฟตรงกับ import จริง ไม่มี cycle และไม่มีการข้ามชั้น (เช่น UI ห้ามคำนวณ EF เอง)
  - ส่วน [`graphify-out/`](graphify-out/) เป็นกราฟโค้ดที่สร้างอัตโนมัติด้วย [graphify](https://github.com/safishamsi/graphify)
- **พัฒนาแบบ 3-Role Loop** (Innovation → Builder → Auditor) ทีละ vertical slice สถานะงานอยู่ใน [`loops/state.json`](loops/state.json)

## เทคโนโลยี

React 19 · TypeScript · Vite · Motion · Vitest · IBM Plex Sans Thai

## เริ่มใช้งาน

```bash
npm install
npm run dev          # http://localhost:5180
npm test             # unit tests (core + domain)
npm run typecheck
npm run graph:check  # ตรวจสถาปัตยกรรม
```

## Roadmap

- [x] S1 — Foundation + หน้าสรุป CFO + กรอกข้อมูลรายเดือน
- [ ] S2 — นำเข้า Excel/CSV เดิม พร้อม dry-run / backup / rollback
- [ ] S3 — รายงาน CFO แยก Scope พร้อมหมายเหตุวิธีการและอ้างอิง EF (export)
- [ ] S4 — จัดการตาราง EF (นำเข้า TGO, ออกเวอร์ชัน, ล็อกต่อปีบัญชีก๊าซ)
- [ ] S5 — แก้ไข/ยกเลิกรายการแบบ reversal entry + หน้าตั้งเป้าหมาย

---

## English summary

**CFO Factory** is a Thai-first web app for an organization's GHG officer. It tracks monthly factory activity data (electricity, fuels, refrigerants, water, waste), calculates emissions by **Scope 1/2/3** and follows targets against a base year. It is built with audit-grade rules aligned with TGO CFO, ISO 14064-1 and the GHG Protocol:

- immutable emission-factor snapshots on every record
- an append-only audit trail
- evidence-gated verification
- strict per-plant isolation with a group roll-up

The architecture rules (layer boundaries, plant-filtering, no UI-side EF math) are enforced by a graph checker (`npm run graph:check`). The UI follows a calm "precision industrial editorial" style: tabular numerals, hairline dividers, spring motion that respects `prefers-reduced-motion`, and a colorblind-validated Scope palette.

*All plant data and emission factors in this repository are sample values for demonstration.*
