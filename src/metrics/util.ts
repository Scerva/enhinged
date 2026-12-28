import { localizer, monthsBefore, type Localizer } from '../lib/time';
import type { Match, Model } from '../model/types';

export const loc = (m: Model): Localizer => localizer(m.tz);

/** Window boundaries: latest 12 months = (recentStart, asOf]; prior 12 = (priorStart, recentStart]. */
export function windows(m: Model) {
  return { recentStart: monthsBefore(m.asOf, 12), priorStart: monthsBefore(m.asOf, 24), end: m.asOf };
}

export const within = (t: Date, after: Date, upTo: Date): boolean => t.getTime() > after.getTime() && t.getTime() <= upTo.getTime();

export const replied = (x: Match) => x.nRecv > 0;
/** Either side shared a number. */
export const hasNumber = (x: Match) => x.number !== undefined;

/** Earliest swipe or match: how far back the activity history goes. */
export function historyStart(m: Model): Date {
  let lo = Infinity;
  if (m.likes.length) lo = Math.min(lo, m.likes[0].t.getTime());
  if (m.skips.length) lo = Math.min(lo, m.skips[0].getTime());
  if (m.matches.length) lo = Math.min(lo, m.matches[0].start.getTime());
  return Number.isFinite(lo) ? new Date(lo) : m.asOf;
}
