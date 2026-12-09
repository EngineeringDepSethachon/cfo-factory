/**
 * Fast monthly bill/meter entry: one row per expected meter of the plant, missing ones first.
 * Type → Enter jumps to the next row; warnings appear inline before saving.
 */
import { useMemo, useRef, useState } from 'react';
import type { Unit } from '../../../core/units.ts';
import { efVersionForYear, entriesFor, precheckActivity, type NewActivityInput } from '../../../domain/activities/service.ts';
import type { ActivityIssue } from '../../../domain/activities/types.ts';
import { StatusPill, Swatch } from '../../primitives/primitives.tsx';
import { useAppStore } from '../../state/AppStore.tsx';
import { fmtQty, scopeVar, SCOPE_SHORT } from '../../tokens/format.ts';

interface Draft {
  qty: string;
  unit: Unit;
  evidence: string;
}

export function QuickEntryPanel({ initialPlantId, initialPeriod, onDone }: { initialPlantId: string; initialPeriod: string; onDone: (msg: string) => void }) {
  const store = useAppStore();
  const [plantId, setPlantId] = useState(initialPlantId);
  const [period, setPeriod] = useState(initialPeriod);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [result, setResult] = useState<string | null>(null);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  const plant = store.plants.find((p) => p.id === plantId)!;
  const year = Number(period.slice(0, 4));
  const efVersionId = efVersionForYear(store.records, store.efVersions, year) ?? '';
  const plantIds = useMemo(() => new Set(store.plants.map((p) => p.id)), [store.plants]);

  const rows = useMemo(() => {
    const expected = plant.expected_activity_types;
    const others = store.activityTypes.filter((t) => !expected.includes(t.id)).map((t) => t.id);
    return [...expected, ...others].map((id) => {
      const type = store.activityTypes.find((t) => t.id === id)!;
      const existing = entriesFor(store.records, plantId, period, id);
      return { type, expected: expected.includes(id), existingQty: existing.reduce((s, r) => s + r.quantity, 0), existingCount: existing.length };
    }).sort((a, b) => Number(b.expected) - Number(a.expected) || Number(a.existingCount > 0) - Number(b.existingCount > 0));
  }, [plant, plantId, period, store.activityTypes, store.records]);

  const draftOf = (id: string, unit: Unit): Draft => drafts[id] ?? { qty: '', unit, evidence: '' };
  const inputOf = (id: string, d: Draft): NewActivityInput => ({
    plant_id: plantId,
    reporting_period: period,
    activity_type_id: id,
    quantity: Number(d.qty.replace(/,/g, '')),
    unit: d.unit,
    ef_version_id: efVersionId,
    evidence_ref: d.evidence.trim() || null,
    note: '',
  });
  const checks = (id: string, d: Draft): ActivityIssue[] =>
    d.qty.trim() === '' ? [] : precheckActivity(inputOf(id, d), { activityTypes: store.activityTypes, efVersions: store.efVersions, existing: store.records, plantIds });

  const filled = rows.filter((r) => (drafts[r.type.id]?.qty ?? '').trim() !== '');
  const blocking = filled.some((r) => checks(r.type.id, draftOf(r.type.id, r.type.defaultUnit)).some((i) => i.severity === 'error'));

  const save = () => {
    let ok = 0;
    const failed: string[] = [];
    for (const r of filled) {
      const res = store.addActivity(inputOf(r.type.id, draftOf(r.type.id, r.type.defaultUnit)));
      if (res.ok) ok += 1;
      else failed.push(`${r.type.nameTh}: ${res.errors.map((e) => e.messageTh).join(', ')}`);
    }
    setDrafts({});
    const msg = `บันทึก ${ok} รายการ · ${plant.name} · ${period}${failed.length ? ` — ไม่สำเร็จ: ${failed.join(' | ')}` : ''}`;
    setResult(msg);
    if (!failed.length) onDone(msg);
  };

  return (
    <div className="qe">
      <div className="qe__ctx">
        <label className="field">
          <span className="field__label">โรงงาน</span>
          <select value={plantId} onChange={(e) => setPlantId(e.target.value)}>
            {store.plants.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">งวด (เดือน)</span>
          <input className="input" type="month" value={period} onChange={(e) => e.target.value && setPeriod(e.target.value)} />
        </label>
        <div className="field">
          <span className="field__label">EF ที่จะล็อก</span>
          <span className="mono small">{efVersionId || '—'}</span>
        </div>
      </div>

      <table className="table qe__table">
        <thead>
          <tr>
            <th>กิจกรรม</th>
            <th className="r">ปริมาณ</th>
            <th>หน่วย</th>
            <th>เลขที่หลักฐาน</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const d = draftOf(r.type.id, r.type.defaultUnit);
            const issues = checks(r.type.id, d);
            const set = (patch: Partial<Draft>) => setDrafts((s) => ({ ...s, [r.type.id]: { ...d, ...patch } }));
            return (
              <tr key={r.type.id} className={r.expected ? '' : 'is-optional'}>
                <td>
                  <div className="qe__name">
                    <span className="scope-tag">
                      <Swatch color={scopeVar(r.type.scope)} />
                      {SCOPE_SHORT[r.type.scope]}
                    </span>
                    <span>{r.type.nameTh}</span>
                  </div>
                  <div className="sub">
                    {r.existingCount > 0 ? (
                      <span className="ok-text">
                        ✓ บันทึกแล้ว {fmtQty(r.existingQty)} {r.type.defaultUnit}
                      </span>
                    ) : r.expected ? (
                      <span className="attn">ยังไม่บันทึก</span>
                    ) : (
                      <span>ไม่บังคับทุกเดือน</span>
                    )}
                    {' · '}
                    {r.type.evidenceHintTh}
                  </div>
                  {issues.length > 0 && (
                    <div className="qe__issues">
                      {issues.map((x) => (
                        <StatusPill key={x.code} tone={x.severity === 'error' ? 'attn' : 'neutral'}>
                          {x.messageTh}
                        </StatusPill>
                      ))}
                    </div>
                  )}
                </td>
                <td className="r">
                  <input
                    ref={(el) => {
                      inputs.current[i] = el;
                    }}
                    className="input input--num"
                    inputMode="decimal"
                    value={d.qty}
                    placeholder="0"
                    aria-label={`ปริมาณ ${r.type.nameTh}`}
                    onChange={(e) => set({ qty: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        inputs.current[i + 1]?.focus();
                      }
                    }}
                  />
                </td>
                <td>
                  <select className="input" value={d.unit} onChange={(e) => set({ unit: e.target.value as Unit })} aria-label="หน่วย">
                    {r.type.allowedUnits.map((u) => (
                      <option key={u}>{u}</option>
                    ))}
                  </select>
                </td>
                <td>
                  <input className="input" value={d.evidence} placeholder="เช่น PEA-6612345" onChange={(e) => set({ evidence: e.target.value })} aria-label="เลขที่หลักฐาน" />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="qe__foot">
        <span className="muted small">
          {filled.length} รายการที่กรอก · กด <kbd>Enter</kbd> เพื่อไปช่องถัดไป
        </span>
        <button className="btn btn--primary" disabled={filled.length === 0 || blocking || !efVersionId} onClick={save}>
          บันทึก {filled.length || ''} รายการ
        </button>
      </div>
      {result && <div className="qe__result small">{result}</div>}
    </div>
  );
}
