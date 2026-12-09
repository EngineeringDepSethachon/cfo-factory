import { useState } from 'react';
import type { ActivityRecord, ActivityType } from '../../../domain/activities/types.ts';
import type { AuditEntry } from '../../../domain/audit/log.ts';
import type { SourceRow } from '../../../domain/reports/summary.ts';
import { StatusPill, Swatch } from '../../primitives/primitives.tsx';
import { fmt3, fmtDateTime, fmtEf, fmtKg, fmtQty, fmtT2, scopeVar, SCOPE_LABEL } from '../../tokens/format.ts';

function EvidenceCell({ r, onLink }: { r: ActivityRecord; onLink: (ref: string) => void }) {
  const [v, setV] = useState('');
  if (r.evidence_ref) return <span className="mono small">{r.evidence_ref}</span>;
  return (
    <form
      className="inline-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (v.trim()) onLink(v.trim());
      }}
    >
      <input className="input input--sm" placeholder="เลขที่บิล/เอกสาร" value={v} onChange={(e) => setV(e.target.value)} aria-label="เลขอ้างอิงหลักฐาน" />
      <button className="btn btn--sm" disabled={!v.trim()}>
        แนบ
      </button>
    </form>
  );
}

export function SourceInspector({
  row,
  type,
  records,
  audit,
  plantName,
  onLinkEvidence,
  onVerify,
}: {
  row: SourceRow;
  type: ActivityType | undefined;
  records: ActivityRecord[];
  audit: AuditEntry[];
  plantName: (id: string) => string;
  onLinkEvidence: (recordId: string, ref: string) => void;
  onVerify: (recordId: string) => void;
}) {
  const sorted = [...records].sort((a, b) => a.reporting_period.localeCompare(b.reporting_period) || a.plant_id.localeCompare(b.plant_id));
  const efs = [...new Map(records.map((r) => [`${r.ef_version_id}|${r.ef_value}`, r])).values()];
  return (
    <div className="inspector">
      <section className="insp-sec">
        <div className="insp-meta">
          <span className="scope-tag">
            <Swatch color={scopeVar(row.scope)} />
            {SCOPE_LABEL[row.scope]}
          </span>
          <span className="muted">{type?.category}</span>
        </div>
        <div className="insp-total num">
          {fmtT2(row.emissionKg)} <span className="muted">tCO2e</span>
        </div>
      </section>

      <section className="insp-sec">
        <h3 className="insp-h">สูตรคำนวณ</h3>
        <div className="formula mono">
          E<sub>kgCO2e</sub> = Σ ( ปริมาณ × ตัวแปลงหน่วย × EF )
        </div>
        <div className="formula mono num">
          = {fmtQty(row.quantity)} {row.unit} × EF → {fmtKg(row.emissionKg)} kgCO2e
        </div>
        <p className="small muted">ค่า EF ถูก snapshot ไว้ในแต่ละรายการตอนบันทึก การออก EF ฉบับใหม่จะไม่เปลี่ยนผลย้อนหลัง</p>
      </section>

      <section className="insp-sec">
        <h3 className="insp-h">แหล่ง EF ที่ใช้</h3>
        {efs.map((r) => (
          <div key={`${r.ef_version_id}${r.ef_value}`} className="ef-row">
            <div className="num">
              <span className="mono">{r.ef_version_id}</span> · <strong>{fmtEf(r.ef_value)}</strong> {r.ef_unit}
            </div>
            <div className="small muted">{r.ef_source}</div>
          </div>
        ))}
      </section>

      <section className="insp-sec">
        <h3 className="insp-h">
          รายการรายเดือน <span className="muted">({records.length})</span>
        </h3>
        <div className="table-scroll">
        <table className="table table--compact">
          <thead>
            <tr>
              <th>งวด</th>
              <th>โรงงาน</th>
              <th className="r">ปริมาณ</th>
              <th className="r">kgCO2e</th>
              <th>หลักฐาน</th>
              <th>สถานะ</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.id}>
                <td className="num">{r.reporting_period}</td>
                <td className="small">{plantName(r.plant_id)}</td>
                <td className="r num" title={`${r.quantity} ${r.unit} × ${r.ef_value} ${r.ef_unit}`}>
                  {fmtQty(r.quantity)} <span className="unit">{r.unit}</span>
                </td>
                <td className="r num">{fmt3(r.emission_kg)}</td>
                <td>
                  <EvidenceCell r={r} onLink={(ref) => onLinkEvidence(r.id, ref)} />
                </td>
                <td>
                  {r.warnings.length > 0 && (
                    <StatusPill tone="attn" title={r.warnings.map((w) => w.messageTh).join('\n')}>
                      ผิดปกติ
                    </StatusPill>
                  )}{' '}
                  {r.verification === 'verified' ? (
                    <StatusPill tone="ok">ยืนยัน</StatusPill>
                  ) : (
                    <button className="btn btn--sm" disabled={!r.evidence_ref} title={r.evidence_ref ? 'ยืนยันว่าตรงกับหลักฐาน' : 'ต้องแนบหลักฐานก่อน'} onClick={() => onVerify(r.id)}>
                      ยืนยัน
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </section>

      <section className="insp-sec">
        <h3 className="insp-h">
          Audit trail <span className="muted">({audit.length})</span>
        </h3>
        <ol className="trail">
          {audit.slice(0, 40).map((e) => (
            <li key={e.id} className="trail__item">
              <div className="trail__when num">{fmtDateTime(e.timestamp)}</div>
              <div>
                <span className="strong">{e.actor}</span> · <span className="mono small">{e.field_changed}</span>
                {e.field_changed !== '*create' && (
                  <span className="small">
                    {' '}
                    {e.old_value ?? '∅'} → {e.new_value ?? '∅'}
                  </span>
                )}
              </div>
              {e.field_changed === '*create' && <div className="small mono muted">{e.new_value}</div>}
              <div className="small muted">
                {e.reason} · {plantName(e.plant_id)}
              </div>
            </li>
          ))}
        </ol>
        {audit.length > 40 && <div className="small muted">แสดง 40 รายการล่าสุด</div>}
      </section>
    </div>
  );
}
