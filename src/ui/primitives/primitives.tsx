import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, type ReactNode } from 'react';
import { useMotionPreset } from '../../motion/springs.ts';
import './primitives.css';

/* ── Status pill: colour + glyph + words, never colour alone ── */
export type Tone = 'ok' | 'attn' | 'neutral';
const GLYPH: Record<Tone, string> = { ok: '✓', attn: '!', neutral: '·' };

export function StatusPill({ tone, children, title }: { tone: Tone; children: ReactNode; title?: string }) {
  return (
    <span className={`pill pill--${tone}`} title={title}>
      <span className="pill__glyph" aria-hidden>
        {GLYPH[tone]}
      </span>
      {children}
    </span>
  );
}

/* ── Spec strip: one surface, cells split by 1px hairlines ── */
export function SpecStrip({ children, label }: { children: ReactNode; label: string }) {
  return (
    <section className="spec-strip" aria-label={label}>
      {children}
    </section>
  );
}

export function SpecCell({ label, value, unit, foot, tone }: { label: string; value: ReactNode; unit?: string; foot?: ReactNode; tone?: Tone }) {
  const isText = typeof value === 'string' && /[^\d.,/−+\-\s]/.test(value);
  return (
    <div className={`spec-cell ${tone ? `spec-cell--${tone}` : ''}`}>
      <div className="spec-cell__label">{label}</div>
      <div className={`spec-cell__value num ${isText ? 'spec-cell__value--text' : ''}`} title={typeof value === 'string' ? value : undefined}>
        {value}
        {unit && <span className="spec-cell__unit">{unit}</span>}
      </div>
      {foot && <div className="spec-cell__foot">{foot}</div>}
    </div>
  );
}

/* ── Slide-over inspector (right drawer) ── */
export function SlideOver({
  open,
  onClose,
  title,
  kicker,
  children,
  width = 560,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  kicker?: ReactNode;
  children: ReactNode;
  width?: number;
}) {
  const m = useMotionPreset();
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    panelRef.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="slide-over__scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={m.fast} onClick={onClose} />
          <motion.aside
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            className="slide-over"
            style={{ width }}
            initial={{ x: m.reduce ? 0 : width, opacity: m.reduce ? 0 : 1 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: m.reduce ? 0 : width, opacity: m.reduce ? 0 : 1 }}
            transition={m.spring}
          >
            <header className="slide-over__head">
              <div>
                {kicker && <div className="slide-over__kicker">{kicker}</div>}
                <h2 className="slide-over__title">{title}</h2>
              </div>
              <button className="btn btn--ghost" onClick={onClose} aria-label="ปิด">
                ปิด <kbd>Esc</kbd>
              </button>
            </header>
            <div className="slide-over__body">{children}</div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

/* ── Segmented control with spring indicator ── */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  layoutId,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
  layoutId: string;
}) {
  const m = useMotionPreset();
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} role="radio" aria-checked={o.value === value} className="segmented__opt" onClick={() => onChange(o.value)}>
          {o.value === value && <motion.span layoutId={layoutId} className="segmented__ind" transition={m.spring} />}
          <span className="segmented__txt">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Swatch({ color }: { color: string }) {
  return <span className="swatch" style={{ background: color }} aria-hidden />;
}
