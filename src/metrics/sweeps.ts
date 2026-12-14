import { tooSmall } from '../lib/stats';
import type { Model } from '../model/types';
import { loc } from './util';

export type SweepDay = { date: string; count: number };
export type SweepsResult = { n: number; days: SweepDay[]; top: SweepDay[] };

/** Local days with five or more unmatches/blocks. */
export function sweeps(m: Model): SweepsResult | null {
  if (tooSmall(m.blocks.length)) return null;
  const l = loc(m);
  const per = new Map<string, number>();
  for (const t of m.blocks) {
    const k = l.dayKey(t);
    per.set(k, (per.get(k) ?? 0) + 1);
  }
  const days = [...per.entries()]
    .filter(([, c]) => c >= 5)
    .map(([date, c]) => ({ date, count: c }))
    .sort((a, b) => b.count - a.count || a.date.localeCompare(b.date));
  if (!days.length) return null;
  return { n: m.blocks.length, days, top: days.slice(0, 2) };
}
