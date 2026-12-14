import { CAP } from '../config';
import { tooSmall } from '../lib/stats';
import { dayIndexToKey } from '../lib/time';
import type { Model } from '../model/types';
import { loc } from './util';

export type DailyCapResult = {
  /** Calendar days counted, from the first capped day through asOf (days with no likes included). */
  n: number;
  cap: number;
  firstDay: string;
  cappedDays: number;
  pct: number;
};

export function dailyCap(m: Model): DailyCapResult | null {
  const l = loc(m);
  const perDay = new Map<number, number>();
  for (const x of m.likes) {
    const d = l.dayIndex(x.t);
    perDay.set(d, (perDay.get(d) ?? 0) + 1);
  }
  const capped = [...perDay.entries()].filter(([, c]) => c >= CAP).map(([d]) => d);
  if (!capped.length) return null;
  const first = Math.min(...capped);
  const last = l.dayIndex(m.asOf);
  const n = last - first + 1;
  if (tooSmall(n)) return null;
  return { n, cap: CAP, firstDay: dayIndexToKey(first), cappedDays: capped.length, pct: capped.length / n };
}
