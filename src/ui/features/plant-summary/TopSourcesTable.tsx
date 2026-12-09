import { motion } from 'motion/react';
import type { SourceRow } from '../../../domain/reports/summary.ts';
import { useMotionPreset } from '../../../motion/springs.ts';
import { StatusPill, Swatch } from '../../primitives/primitives.tsx';
import { fmtPct, fmtQty, fmtT2, scopeVar, SCOPE_SHORT } from '../../tokens/format.ts';

function statusOf(r: SourceRow) {
  if (r.missingEvidence > 0) return <StatusPill tone="attn">ขาดหลักฐาน {r.missingEvidence}</StatusPill>;
  if (r.flagged > 0) return <StatusPill tone="attn">ผิดปกติ {r.flagged}</StatusPill>;
  if (r.unverified > 0) return <StatusPill tone="neutral">รอยืนยัน {r.unverified}</StatusPill>;
  return <StatusPill tone="ok">ยืนยันแล้ว</StatusPill>;
}

export function TopSourcesTable({
  rows,
  activeId,
  onOpen,
  plantName,
}: {
  rows: SourceRow[];
  activeId: string | null;
  onOpen: (id: string) => void;
  plantName: (id: string) => string;
}) {
  const m = useMotionPreset();
  const maxShare = Math.max(...rows.map((r) => r.sharePct), 1);
  return (
    <section className="sources">
      <div className="section-head">
        <h2 className="section-title">แหล่งปล่อยหลักและสัดส่วนตาม Scope</h2>
        <span className="muted">คลิกแถวเพื่อดูสูตร แหล่ง EF หลักฐาน และ audit trail</span>
      </div>
      {rows.length === 0 ? (
        <div className="empty">ยังไม่มีข้อมูลกิจกรรมในช่วงนี้</div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th className="c-rank">#</th>
              <th>แหล่งปล่อย</th>
              <th>Scope</th>
              <th className="r">ปริมาณกิจกรรมสะสม</th>
              <th className="c-share">สัดส่วน</th>
              <th className="r">การปล่อย (tCO2e)</th>
              <th>สถานะ audit</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr
                key={r.activityTypeId}
                className={`is-clickable ${activeId === r.activityTypeId ? 'is-selected' : ''}`}
                onClick={() => onOpen(r.activityTypeId)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpen(r.activityTypeId)}
                tabIndex={0}
              >
                <td className="c-rank num">
                  {activeId === r.activityTypeId && <motion.span layoutId="src-active" className="row-ind" transition={m.spring} />}
                  {i + 1}
                </td>
                <td>
                  <div className="strong">{r.nameTh}</div>
                  <div className="sub">{r.plantIds.map(plantName).join(' · ')}</div>
                </td>
                <td>
                  <span className="scope-tag">
                    <Swatch color={scopeVar(r.scope)} />
                    {SCOPE_SHORT[r.scope]}
                  </span>
                </td>
                <td className="r num">
                  {fmtQty(r.quantity)} <span className="unit">{r.unit}</span>
                </td>
                <td className="c-share">
                  <div className="share">
                    <span className="share__bar">
                      <span style={{ width: `${(r.sharePct / maxShare) * 100}%`, background: scopeVar(r.scope) }} />
                    </span>
                    <span className="num share__val">{fmtPct(r.sharePct)}%</span>
                  </div>
                </td>
                <td className="r num strong">{fmtT2(r.emissionKg)}</td>
                <td>{statusOf(r)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
