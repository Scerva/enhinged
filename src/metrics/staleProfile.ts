import type { Model } from '../model/types';
import { loc } from './util';

export type StaleProfileResult = { n: number; days: number; last: string };

/** Local calendar days since the newest active prompt answer was written. */
export function staleProfile(m: Model): StaleProfileResult | null {
  const active = m.prompts.filter((p) => p.active);
  if (!active.length) return null;
  const newest = active.reduce((a, b) => (b.t > a.t ? b : a)).t;
  const l = loc(m);
  return { n: active.length, days: l.dayIndex(m.asOf) - l.dayIndex(newest), last: l.dayKey(newest) };
}
