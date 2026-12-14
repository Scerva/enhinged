import { SESSION_GAP_MIN } from '../config';
import { count, tooSmall } from '../lib/stats';
import { DAY, HOUR } from '../lib/time';
import type { Model } from '../model/types';
import { gotNumber, loc } from './util';

export type AttendanceResult = {
  /** Active local days in the last 365 days. */
  n: number;
  days: number;
  sessions: number;
  perDay: number;
  hours: number;
  numbers: number;
  matches: number;
  /** null when no numbers in the window. */
  hpn: number | null;
  minutesPerMatch: number | null;
};

export function attendance(m: Model): AttendanceResult | null {
  if (!m.http || m.http.length === 0) return null;
  const end = m.asOf.getTime();
  const start = end - 365 * DAY;
  const l = loc(m);
  const gap = SESSION_GAP_MIN * 60_000;
  const days = new Set<number>();
  let sessions = 0;
  let totalMs = 0;
  let sStart = NaN;
  let prev = NaN;
  for (const t of m.http) {
    if (t <= start || t > end) continue;
    days.add(l.dayIndex(t));
    if (Number.isNaN(prev) || t - prev > gap) {
      if (!Number.isNaN(prev)) totalMs += prev - sStart;
      sessions++;
      sStart = t;
    }
    prev = t;
  }
  if (!Number.isNaN(prev)) totalMs += prev - sStart;
  if (tooSmall(days.size)) return null;
  const inWin = (d: Date) => d.getTime() > start && d.getTime() <= end;
  const numbers = count(m.matches, (x) => gotNumber(x) && inWin(x.number!.t));
  const matches = count(m.matches, (x) => inWin(x.start));
  const hours = totalMs / HOUR;
  return {
    n: days.size,
    days: days.size,
    sessions,
    perDay: sessions / days.size,
    hours,
    numbers,
    matches,
    hpn: numbers ? hours / numbers : null,
    minutesPerMatch: matches ? (hours * 60) / matches : null,
  };
}
