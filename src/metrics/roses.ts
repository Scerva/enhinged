import { count, tooSmall } from '../lib/stats';
import { DAY } from '../lib/time';
import type { Model } from '../model/types';

export type RosesResult = { n: number; perWeek: number; commented: number; commentPct: number };

export function roses(m: Model): RosesResult | null {
  const n = m.roses.length;
  if (tooSmall(n)) return null;
  const weeks = Math.max(1, (m.asOf.getTime() - m.firstEvent.getTime()) / (7 * DAY));
  const commented = count(m.roses, (r) => r.comment !== null);
  return { n, perWeek: n / weeks, commented, commentPct: commented / n };
}
