import type { Plant, PlantScope } from '../../../domain/plants/types.ts';
import { StatusPill } from '../../primitives/primitives.tsx';

export function ContextBar({
  plants,
  scope,
  onScope,
  year,
  years,
  onYear,
  efVersionIds,
  onAddData,
  theme,
  onTheme,
  actor,
}: {
  plants: readonly Plant[];
  scope: PlantScope;
  onScope: (s: PlantScope) => void;
  year: number;
  years: number[];
  onYear: (y: number) => void;
  efVersionIds: string[];
  onAddData: () => void;
  theme: 'light' | 'dark';
  onTheme: () => void;
  actor: string;
}) {
  const scopeValue = scope.kind === 'group' ? '__group' : scope.plantId;
  return (
    <header className="ctxbar">
      <div className="ctxbar__brand">
        <span className="ctxbar__mark">CFO</span>
        <span className="ctxbar__sub">คาร์บอนฟุตพริ้นท์องค์กร</span>
      </div>

      <div className="ctxbar__selectors">
        <label className="field">
          <span className="field__label">มุมมอง</span>
          <select value={scopeValue} onChange={(e) => onScope(e.target.value === '__group' ? { kind: 'group' } : { kind: 'plant', plantId: e.target.value })}>
            <option value="__group">รวมทุกโรงงาน (Group)</option>
            {plants.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">ปีรายงาน</span>
          <select value={year} onChange={(e) => onYear(Number(e.target.value))}>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
        <div className="field">
          <span className="field__label">EF ที่ล็อก</span>
          {efVersionIds.length === 0 ? (
            <StatusPill tone="neutral">ยังไม่มีข้อมูล</StatusPill>
          ) : efVersionIds.length === 1 ? (
            <StatusPill tone="ok" title="ผลคำนวณทั้งปีอ้างอิง EF ฉบับเดียว">
              <span className="mono">{efVersionIds[0]}</span>
            </StatusPill>
          ) : (
            <StatusPill tone="attn" title={efVersionIds.join(', ')}>
              EF ปน {efVersionIds.length} ฉบับ
            </StatusPill>
          )}
        </div>
      </div>

      <div className="ctxbar__actions">
        <button className="btn btn--primary" onClick={onAddData}>
          + เพิ่มบิล/มิเตอร์
        </button>
        <button className="btn" disabled title="Slice ถัดไป: นำเข้า Excel/CSV พร้อม dry-run">
          นำเข้า Excel
        </button>
        <button className="btn" disabled title="Slice ถัดไป: รายงาน CFO แยก Scope">
          รายงาน
        </button>
        <button className="btn btn--ghost" onClick={onTheme} aria-label="สลับโหมดสี">
          {theme === 'light' ? 'โหมดมืด' : 'โหมดสว่าง'}
        </button>
        <span className="ctxbar__actor" title="ผู้บันทึกใน audit log">
          {actor}
        </span>
      </div>
    </header>
  );
}
