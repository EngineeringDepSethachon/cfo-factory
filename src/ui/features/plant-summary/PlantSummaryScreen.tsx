import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { THAI_MONTHS_SHORT, toPeriod } from '../../../core/period.ts';
import { auditTrailFor } from '../../../domain/audit/log.ts';
import { scopeLabel } from '../../../domain/plants/scope.ts';
import type { PlantScope } from '../../../domain/plants/types.ts';
import { buildPlantSummary } from '../../../domain/reports/summary.ts';
import { useMotionPreset } from '../../../motion/springs.ts';
import { QuickEntryPanel } from '../data-entry/QuickEntryPanel.tsx';
import { SlideOver, SpecCell, SpecStrip } from '../../primitives/primitives.tsx';
import { useAppStore } from '../../state/AppStore.tsx';
import { fmtPct, fmtT } from '../../tokens/format.ts';
import { ContextBar } from './ContextBar.tsx';
import { MonthlyScopeChart } from './MonthlyScopeChart.tsx';
import { SourceInspector } from './SourceInspector.tsx';
import { TopSourcesTable } from './TopSourcesTable.tsx';
import { YtdPanel } from './YtdPanel.tsx';
import './plant-summary.css';

function useTheme() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const forced = new URLSearchParams(window.location.search).get('theme');
    if (forced === 'light' || forced === 'dark') return forced;
    const saved = localStorage.getItem('cfo-theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('cfo-theme', theme);
  }, [theme]);
  return [theme, () => setTheme((t) => (t === 'light' ? 'dark' : 'light'))] as const;
}

export function PlantSummaryScreen() {
  const store = useAppStore();
  const [theme, toggleTheme] = useTheme();
  const today = useMemo(() => new Date(), []);
  const [scope, setScope] = useState<PlantScope>({ kind: 'group' });
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState<number | null>(null);
  const [inspect, setInspect] = useState<string | null>(null);
  const [entry, setEntry] = useState<{ plantId: string; period: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const m = useMotionPreset();

  const years = useMemo(() => {
    const ys = new Set(store.records.map((r) => Number(r.reporting_period.slice(0, 4))));
    ys.add(today.getFullYear());
    return [...ys].sort((a, b) => b - a);
  }, [store.records, today]);

  const s = useMemo(
    () => buildPlantSummary({ plants: store.plants, activityTypes: store.activityTypes, records: store.records, targets: store.targets, scope, year, today }),
    [store.plants, store.activityTypes, store.records, store.targets, scope, year, today],
  );

  const plantName = useCallback((id: string) => store.plants.find((p) => p.id === id)?.name ?? id, [store.plants]);
  const typeName = useCallback((id: string) => store.activityTypes.find((t) => t.id === id)?.nameTh ?? id, [store.activityTypes]);

  const row = s.sources.find((x) => x.activityTypeId === inspect);
  const rowRecords = useMemo(() => (row ? store.records.filter((r) => row.recordIds.includes(r.id)) : []), [row, store.records]);
  const rowAudit = useMemo(() => (row ? auditTrailFor(store.audit, 'activity', new Set(row.recordIds)) : []), [row, store.audit]);

  const openEntry = (period?: string) => {
    const plantId = scope.kind === 'plant' ? scope.plantId : store.plants[0]!.id;
    const defaultPeriod = period ?? toPeriod(year, Math.max(1, year === today.getFullYear() ? today.getMonth() : 12));
    setEntry({ plantId, period: defaultPeriod });
  };

  // When filling a gap from the chart in group view, jump to the first plant that is missing data.
  const fillMonth = (period: string) => {
    const bucket = s.months.find((b) => b.period === period);
    const plantId = scope.kind === 'plant' ? scope.plantId : (bucket?.missing[0]?.plant_id ?? store.plants[0]!.id);
    setEntry({ plantId, period });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  const top = s.sources[0];
  const gapNames = s.months.filter((b) => b.status === 'partial' || b.status === 'missing').map((b) => THAI_MONTHS_SHORT[b.monthIndex]);
  const closedMonths = s.completeMonths + s.gapMonths;

  return (
    <div className="app">
      <ContextBar
        plants={store.plants}
        scope={scope}
        onScope={(sc) => {
          setScope(sc);
          setInspect(null);
        }}
        year={year}
        years={years}
        onYear={(y) => {
          setYear(y);
          setMonth(null);
        }}
        efVersionIds={s.efVersionIds}
        onAddData={() => openEntry()}
        theme={theme}
        onTheme={toggleTheme}
        actor={store.actor}
      />

      {store.loadError && <div className="banner banner--attn">โหลดข้อมูลที่บันทึกไว้ไม่ได้: {store.loadError} — กำลังแสดงข้อมูลตัวอย่างและจะไม่บันทึกทับ</div>}

      <main className="page">
        <div className="page__title">
          <h1>{scopeLabel(store.plants, scope)}</h1>
          <span className="muted">
            สรุปคาร์บอนฟุตพริ้นท์องค์กร ปี {year} · {s.recordCount} รายการกิจกรรม
          </span>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={`${scope.kind === 'group' ? 'g' : scope.plantId}-${year}`}
            initial={{ opacity: 0, y: m.reduce ? 0 : 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={m.mid}
          >
            <section className="band">
              <div className="band__left">
                <YtdPanel s={s} priorYear={year - 1} />
              </div>
              <div className="band__right">
                <MonthlyScopeChart
                  months={s.months}
                  year={year}
                  selected={month}
                  onSelect={setMonth}
                  onFillMonth={fillMonth}
                  missingLabel={(x) => (scope.kind === 'group' ? `${typeName(x.activity_type_id)} (${plantName(x.plant_id)})` : typeName(x.activity_type_id))}
                />
              </div>
            </section>

            <SpecStrip label="ข้อมูลสำคัญ">
              <SpecCell
                label={`เป้าหมายปี ${year}`}
                value={s.target ? fmtT(s.target.targetKg) : '—'}
                unit={s.target ? 'tCO2e' : undefined}
                foot={s.target ? `ปีฐาน ${s.target.baseYear}: ${fmtT(s.target.baseKg)} t · ลด ${fmtPct(s.target.reductionPct)}%` : 'ยังไม่ตั้งเป้า'}
              />
              <SpecCell
                label="เดือนที่ข้อมูลครบ"
                value={`${s.completeMonths}/${closedMonths}`}
                unit="เดือน"
                tone={s.gapMonths > 0 ? 'attn' : undefined}
                foot={gapNames.length ? `ไม่ครบ: ${gapNames.join(', ')}` : 'ครบทุกเดือนที่ปิดงวดแล้ว'}
              />
              <SpecCell label="แหล่งปล่อยสูงสุด" value={top ? top.nameTh : '—'} foot={top ? `${fmtPct(top.sharePct)}% ของทั้งหมด · ${fmtT(top.emissionKg)} t` : undefined} />
              <SpecCell
                label="ความพร้อม Audit"
                value={s.readiness.missingEvidence === 0 ? 'พร้อม' : `ขาด ${s.readiness.missingEvidence}`}
                unit={s.readiness.missingEvidence === 0 ? undefined : 'หลักฐาน'}
                tone={s.readiness.missingEvidence > 0 ? 'attn' : 'ok'}
                foot={`แนบหลักฐาน ${fmtPct(s.readiness.evidencePct)}% · รอยืนยัน ${s.readiness.unverified} · ผิดปกติ ${s.readiness.flagged}`}
              />
            </SpecStrip>

            <TopSourcesTable rows={s.sources} activeId={inspect} onOpen={setInspect} plantName={plantName} />
          </motion.div>
        </AnimatePresence>
      </main>

      <SlideOver open={!!row} onClose={() => setInspect(null)} kicker={`แหล่งปล่อย · ${scopeLabel(store.plants, scope)} · ${year}`} title={row?.nameTh ?? ''} width={720}>
        {row && (
          <SourceInspector
            row={row}
            type={store.activityTypes.find((t) => t.id === row.activityTypeId)}
            records={rowRecords}
            audit={rowAudit}
            plantName={plantName}
            onLinkEvidence={(id, ref) => store.linkEvidence(id, ref, 'แนบหลักฐานจากหน้าตรวจสอบ')}
            onVerify={(id) => store.verify(id, 'ตรวจสอบตรงกับหลักฐานแล้ว')}
          />
        )}
      </SlideOver>

      <SlideOver open={!!entry} onClose={() => setEntry(null)} kicker="บันทึกข้อมูลกิจกรรม" title="เพิ่มบิล / ค่ามิเตอร์ประจำเดือน" width={720}>
        {entry && (
          <QuickEntryPanel
            key={`${entry.plantId}-${entry.period}`}
            initialPlantId={entry.plantId}
            initialPeriod={entry.period}
            onDone={(msg) => {
              setEntry(null);
              setToast(msg);
            }}
          />
        )}
      </SlideOver>

      <AnimatePresence>
        {toast && (
          <motion.div className="toast" role="status" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={m.spring}>
            ✓ {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
