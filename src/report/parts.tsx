import type { ReactNode } from 'react';
import { MIN_N } from '../config';

export function Section(props: { id: string; kicker: string; title: string; children: ReactNode }) {
  return (
    <section className="section" aria-labelledby={`${props.id}-h`}>
      <p className="kicker">{props.kicker}</p>
      <h2 id={`${props.id}-h`}>{props.title}</h2>
      {props.children}
    </section>
  );
}

/** Shown in place of a section whose metric returned null. */
export function NotEnough({ children }: { children: ReactNode }) {
  return (
    <p className="not-enough">
      {children} Sections stay hidden until every rate rests on at least {MIN_N} cases.
    </p>
  );
}

export function Stat(props: { label: string; value: string; note?: string }) {
  return (
    <div className="stat">
      <div className="stat-label">{props.label}</div>
      <div className="stat-value">{props.value}</div>
      {props.note && <div className="stat-note">{props.note}</div>}
    </div>
  );
}

/**
 * One horizontal bar on a 0..max track. `tip` is the hover text; the visible label sits outside
 * the bar so it never depends on the bar's color.
 */
export function Bar(props: { value: number | null; max: number; tip: string; tone?: 'accent' | 'muted'; marker?: number | null }) {
  const w = props.value == null || props.max <= 0 ? 0 : Math.max(0, Math.min(1, props.value / props.max));
  const m = props.marker == null || props.max <= 0 ? null : Math.min(1, props.marker / props.max);
  return (
    <div className="bar-track" data-tip={props.tip} tabIndex={0} aria-label={props.tip}>
      {w > 0 && <div className={`bar-fill ${props.tone ?? 'accent'}`} style={{ width: `${w * 100}%` }} />}
      {m != null && <div className="bar-marker" style={{ left: `${m * 100}%` }} />}
    </div>
  );
}

export function Legend({ items }: { items: { tone: 'accent' | 'muted' | 'marker'; label: string }[] }) {
  return (
    <ul className="legend">
      {items.map((i) => (
        <li key={i.label}>
          <span className={`swatch ${i.tone}`} aria-hidden />
          {i.label}
        </li>
      ))}
    </ul>
  );
}
