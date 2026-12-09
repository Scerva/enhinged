import { count, median, rate, tooSmall } from '../lib/stats';
import type { Match, Model } from '../model/types';
import { gotNumber, replied, windows, within } from './util';

export type PeriodColumn = {
  matches: number;
  replied: number;
  replyRate: number | null;
  herFirst: number;
  herFirstRate: number | null;
  tenPlus: number;
  tenPlusRate: number | null;
  medianMsgs: number | null;
  numbers: number;
  numberRate: number | null;
};

/** The per-match comparison table: earlier period · latest 12 months · all. Rates are null under MIN_N. */
export type PeriodTableResult = { n: number; earlier: PeriodColumn; latest: PeriodColumn; all: PeriodColumn };

function column(xs: Match[]): PeriodColumn {
  const n = xs.length;
  const small = tooSmall(n);
  const r = count(xs, replied);
  const h = count(xs, (x) => x.openedBy === 'received');
  const t = count(xs, (x) => x.msgs.length >= 10);
  const num = count(xs, gotNumber);
  return {
    matches: n,
    replied: r,
    replyRate: small ? null : rate(r, n),
    herFirst: h,
    herFirstRate: small ? null : rate(h, n),
    tenPlus: t,
    tenPlusRate: small ? null : rate(t, n),
    medianMsgs: small ? null : median(xs.map((x) => x.msgs.length)),
    numbers: num,
    numberRate: small ? null : rate(num, n),
  };
}

export function periodTable(m: Model): PeriodTableResult | null {
  if (tooSmall(m.matches.length)) return null;
  const { recentStart, end } = windows(m);
  const latest = m.matches.filter((x) => within(x.start, recentStart, end));
  const earlier = m.matches.filter((x) => x.start.getTime() <= recentStart.getTime());
  return { n: m.matches.length, earlier: column(earlier), latest: column(latest), all: column(m.matches) };
}
