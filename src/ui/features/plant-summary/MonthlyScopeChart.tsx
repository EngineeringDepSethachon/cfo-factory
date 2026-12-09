import { motion } from 'motion/react';
import { useLayoutEffect, useRef, useState } from 'react';
import type { Scope } from '../../../core/ef.ts';
import { THAI_MONTHS_SHORT } from '../../../core/period.ts';
import type { MonthBucket } from '../../../domain/reports/summary.ts';
import { useMotionPreset } from '../../../motion/springs.ts';
import { Segmented, StatusPill, Swatch } from '../../primitives/primitives.tsx';
import { fmtT, scopeVar, SCOPE_LABEL, SCOPE_SHORT } from '../../tokens/format.ts';

const H = 248;
const PAD = { l: 48, r: 8, t: 24, b: 40 };
const STACK: Scope[] = [1, 2, 3]; // bottom → top
const GAP = 2;

function niceScale(maxKg: number): { max: number; ticks: number[] } {
  const maxT = Math.max(maxKg / 1000, 1);
  const rough = maxT / 4;
  const mag = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((s) => s * mag).find((s) => s >= rough)!;
  const top = Math.ceil(maxT / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(v);
  return { max: top * 1000, ticks };
}

/** rect with only the top corners rounded (data end), anchored square at the baseline */
function topRounded(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.min(r, h, w / 2);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

const STATUS_TEXT: Record<MonthBucket['status'], string> = {
  complete: 'ครบ',
  partial: 'ไม่ครบ',
  missing: 'ไม่มีข้อมูล',
  open: 'เดือนปัจจุบัน',
  future: 'ยังไม่ถึง',
};

export function MonthlyScopeChart({
  months,
  year,
  selected,
  onSelect,
  onFillMonth,
  missingLabel,
}: {
  months: MonthBucket[];
  year: number;
  selected: number | null;
  onSelect: (i: number | null) => void;
  onFillMonth: (period: string) => void;
  missingLabel: (m: MonthBucket['missing'][number]) => string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640);
  const [hover, setHover] = useState<number | null>(null);
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const motionP = useMotionPreset();

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setW(Math.max(320, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const recorded = months.filter((m) => m.totalKg > 0);
  const { max, ticks } = niceScale(Math.max(...months.map((m) => m.totalKg), 0));
  const avgKg = recorded.length ? recorded.reduce((s, m) => s + m.totalKg, 0) / recorded.length : max / 2;
  const innerW = w - PAD.l - PAD.r;
  const innerH = H - PAD.t - PAD.b;
  const band = innerW / 12;
  const barW = Math.min(30, band * 0.58);
  const y = (kg: number) => PAD.t + innerH - (kg / max) * innerH;

  const lastWithData = [...months].reverse().find((m) => m.totalKg > 0)?.monthIndex ?? null;
  const active = hover ?? selected ?? lastWithData;
  const am = active !== null ? months[active] : undefined;

  return (
    <div className="mchart">
      <div className="mchart__head">
        <div>
          <div className="eyebrow">การปล่อยรายเดือน ม.ค.–ธ.ค. {year}</div>
          <div className="mchart__legend">
            {STACK.map((s) => (
              <span key={s} className="mchart__legend-item">
                <Swatch color={scopeVar(s)} />
                {SCOPE_LABEL[s]}
              </span>
            ))}
          </div>
        </div>
        <Segmented
          label="มุมมองข้อมูลรายเดือน"
          layoutId="mchart-view"
          value={view}
          onChange={setView}
          options={[
            { value: 'chart', label: 'กราฟ' },
            { value: 'table', label: 'ตาราง' },
          ]}
        />
      </div>

      {/* Scrub readout — fixed position, never covers bars */}
      <div className="mchart__readout" aria-live="polite">
        {am ? (
          <>
            <span className="mchart__readout-month">
              {THAI_MONTHS_SHORT[am.monthIndex]} {year}
              {selected === am.monthIndex && <span className="mchart__pin">ปักหมุด</span>}
            </span>
            {STACK.map((s) => (
              <span key={s} className="mchart__readout-val num">
                <Swatch color={scopeVar(s)} />
                {SCOPE_SHORT[s]} {fmtT(am.byScope[s])}
              </span>
            ))}
            <span className="mchart__readout-total num">รวม {fmtT(am.totalKg)} tCO2e</span>
            <StatusPill tone={am.status === 'complete' ? 'ok' : am.status === 'partial' || am.status === 'missing' ? 'attn' : 'neutral'}>
              {STATUS_TEXT[am.status]}
              {am.missing.length > 0 && am.status !== 'future' ? ` · ขาด ${am.missing.length}` : ''}
            </StatusPill>
          </>
        ) : (
          <span className="muted">ยังไม่มีข้อมูลในปีนี้</span>
        )}
      </div>

      <div ref={wrapRef} className="mchart__plot">
        {view === 'chart' ? (
          <svg width={w} height={H} role="img" aria-label={`กราฟแท่งซ้อนการปล่อยก๊าซเรือนกระจกรายเดือนปี ${year} แยกตาม Scope`}>
            <defs>
              <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="6" stroke="var(--attn)" strokeWidth="1.2" opacity="0.55" />
              </pattern>
            </defs>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={PAD.l} x2={w - PAD.r} y1={y(t * 1000)} y2={y(t * 1000)} stroke="var(--hairline)" strokeWidth={1} />
                <text x={PAD.l - 8} y={y(t * 1000)} dy="0.32em" textAnchor="end" className="mchart__tick num">
                  {t.toLocaleString('th-TH')}
                </text>
              </g>
            ))}
            <text x={4} y={10} textAnchor="start" className="mchart__axis-unit">
              tCO2e
            </text>

            {months.map((m) => {
              const cx = PAD.l + band * m.monthIndex + band / 2;
              const x = cx - barW / 2;
              const isActive = active === m.monthIndex;
              const dim = selected !== null && selected !== m.monthIndex;
              let acc = 0;
              const segs = STACK.filter((s) => m.byScope[s] > 0);
              return (
                <g key={m.period}>
                  {isActive && <rect x={PAD.l + band * m.monthIndex + 2} y={PAD.t} width={band - 4} height={innerH} fill="var(--surface)" rx={3} />}
                  {(m.status === 'missing' || m.status === 'open') && (
                    <rect
                      x={x}
                      y={y(avgKg)}
                      width={barW}
                      height={innerH + PAD.t - y(avgKg)}
                      fill={m.status === 'missing' ? 'url(#hatch)' : 'none'}
                      stroke={m.status === 'missing' ? 'var(--attn)' : 'var(--hairline-strong)'}
                      strokeDasharray="3 3"
                      rx={3}
                    />
                  )}
                  <motion.g animate={{ opacity: dim ? 0.4 : 1 }} transition={motionP.fast}>
                    {segs.map((s, idx) => {
                      const v = m.byScope[s];
                      const y0 = y(acc + v);
                      const y1 = y(acc);
                      acc += v;
                      const isTop = idx === segs.length - 1;
                      const h = Math.max(0, y1 - y0 - (idx > 0 ? GAP : 0));
                      return isTop ? (
                        <path key={s} d={topRounded(x, y0, barW, h, 4)} fill={scopeVar(s)} />
                      ) : (
                        <rect key={s} x={x} y={y0} width={barW} height={h} fill={scopeVar(s)} />
                      );
                    })}
                  </motion.g>
                  <text x={cx} y={H - PAD.b + 16} textAnchor="middle" className={`mchart__month ${isActive ? 'is-active' : ''}`}>
                    {THAI_MONTHS_SHORT[m.monthIndex]}
                  </text>
                  {(m.status === 'partial' || m.status === 'missing') && (
                    <g aria-hidden>
                      <circle cx={cx} cy={H - PAD.b + 30} r={6} fill="var(--attn)" />
                      <text x={cx} y={H - PAD.b + 30} dy="0.35em" textAnchor="middle" className="mchart__flag">
                        !
                      </text>
                    </g>
                  )}
                  <rect
                    x={PAD.l + band * m.monthIndex}
                    y={0}
                    width={band}
                    height={H}
                    fill="transparent"
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHover(m.monthIndex)}
                    onMouseLeave={() => setHover(null)}
                    onClick={() => onSelect(selected === m.monthIndex ? null : m.monthIndex)}
                  >
                    <title>{`${THAI_MONTHS_SHORT[m.monthIndex]} ${year}: ${fmtT(m.totalKg)} tCO2e (${STATUS_TEXT[m.status]})`}</title>
                  </rect>
                </g>
              );
            })}
          </svg>
        ) : (
          <table className="table table--compact">
            <thead>
              <tr>
                <th>เดือน</th>
                {STACK.map((s) => (
                  <th key={s} className="r">
                    {SCOPE_SHORT[s]} (t)
                  </th>
                ))}
                <th className="r">รวม (tCO2e)</th>
                <th>สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.period} onClick={() => onSelect(m.monthIndex)} className={selected === m.monthIndex ? 'is-selected' : ''}>
                  <td>{THAI_MONTHS_SHORT[m.monthIndex]}</td>
                  {STACK.map((s) => (
                    <td key={s} className="r">
                      {fmtT(m.byScope[s])}
                    </td>
                  ))}
                  <td className="r strong">{fmtT(m.totalKg)}</td>
                  <td>{STATUS_TEXT[m.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {am && am.missing.length > 0 && am.status !== 'future' && (
        <div className="mchart__gaps">
          <span className="mchart__gaps-label">ยังขาด:</span>
          <span className="mchart__gaps-list">{am.missing.map(missingLabel).join(' · ')}</span>
          <button className="btn btn--sm" onClick={() => onFillMonth(am.period)}>
            กรอกข้อมูลเดือนนี้ →
          </button>
        </div>
      )}
    </div>
  );
}
