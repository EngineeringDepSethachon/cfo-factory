import { motion } from 'motion/react';
import { THAI_MONTHS_SHORT } from '../../../core/period.ts';
import type { PlantSummary } from '../../../domain/reports/summary.ts';
import { useMotionPreset } from '../../../motion/springs.ts';
import { StatusPill, Swatch } from '../../primitives/primitives.tsx';
import { fmtKg, fmtPct, fmtSigned, fmtT, scopeVar, SCOPE_SHORT } from '../../tokens/format.ts';

export function YtdPanel({ s, priorYear }: { s: PlantSummary; priorYear: number }) {
  const m = useMotionPreset();
  const t = s.target;
  const change = s.comparable.changePct;
  const usedClamped = t ? Math.min(t.usedPct, 100) : 0;
  return (
    <div className="ytd">
      <div className="eyebrow">
        การปล่อยสุทธิสะสม (YTD) · ม.ค.–{THAI_MONTHS_SHORT[Math.max(0, s.monthsElapsed - 1)]} {s.year}
      </div>
      <div className="ytd__hero num">
        {fmtT(s.ytdKg)}
        <span className="ytd__unit">tCO2e</span>
      </div>
      <div className="ytd__kg num">{fmtKg(s.ytdKg)} kgCO2e</div>

      <div className="ytd__scopes">
        {([1, 2, 3] as const).map((sc) => (
          <span key={sc} className="ytd__scope num">
            <Swatch color={scopeVar(sc)} />
            {SCOPE_SHORT[sc]} <strong>{fmtT(s.scopeTotals[sc])}</strong>
          </span>
        ))}
      </div>

      <div className="ytd__row">
        <span className="ytd__row-label">เทียบช่วงเดียวกันปี {priorYear}</span>
        {change === null ? (
          <span className="muted">ไม่มีข้อมูลเทียบ</span>
        ) : (
          <span className="num">
            <StatusPill tone={change <= 0 ? 'ok' : 'attn'}>{fmtSigned(change)}%</StatusPill>
          </span>
        )}
      </div>
      <div className="ytd__note">
        เทียบแบบ like-for-like เฉพาะ {s.comparable.months} เดือนที่ข้อมูลครบ ({fmtT(s.comparable.currentKg)} vs {fmtT(s.comparable.priorKg)} t)
      </div>

      {t ? (
        <div className="target">
          <div className="target__head">
            <span>
              เป้าหมายปี {s.year} <span className="muted">(ลด {fmtPct(t.reductionPct)}% จากปีฐาน {t.baseYear})</span>
            </span>
            <StatusPill tone={t.onTrack ? 'ok' : 'attn'}>{t.onTrack ? 'อยู่ในแผน' : 'เกินแผน'}</StatusPill>
          </div>
          <div className="target__bar" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(t.usedPct)} aria-label="สัดส่วนที่ใช้ไปของเป้าหมาย">
            <motion.div className={`target__fill ${t.onTrack ? '' : 'is-over'}`} initial={{ width: 0 }} animate={{ width: `${usedClamped}%` }} transition={m.spring} />
            <div className="target__pace" style={{ left: `${Math.min(t.pacePct, 100)}%` }} title="ระดับที่ควรเป็นตามสัดส่วนเวลา" />
          </div>
          <div className="target__legend num">
            <span>
              ใช้ไป <strong>{fmtPct(t.usedPct)}%</strong>
            </span>
            <span className="muted">ตามแผนควร ≤ {fmtPct(t.pacePct)}%</span>
          </div>
          <div className="target__quota num">
            <span className="muted">โควตาคงเหลือ</span>
            <strong className={t.remainingKg < 0 ? 'attn' : ''}>{fmtT(t.remainingKg)} tCO2e</strong>
            <span className="muted">จาก {fmtT(t.targetKg)}</span>
          </div>
          {t.plantsWithoutTarget.length > 0 && <div className="ytd__note attn">มี {t.plantsWithoutTarget.length} โรงงานที่ยังไม่ได้ตั้งเป้า — ไม่ถูกรวมในเป้ากลุ่ม</div>}
          {s.gapMonths > 0 && <div className="ytd__note attn">ข้อมูลยังขาด {s.gapMonths} เดือน — YTD อาจต่ำกว่าจริง</div>}
        </div>
      ) : (
        <div className="ytd__note">ยังไม่ได้ตั้งเป้าหมายสำหรับปี {s.year}</div>
      )}
    </div>
  );
}
