import { count, rate, tooSmall } from '../lib/stats';
import type { Model } from '../model/types';
import { gotNumber } from './util';

export type WhoOpensResult = {
  n: number;
  herCount: number;
  myCount: number;
  herShare: number;
  /** Number rate when she opened; null when she opened fewer than MIN_N. */
  herConv: number | null;
  myConv: number | null;
  /** herConv / myConv */
  ratio: number | null;
};

export function whoOpens(m: Model): WhoOpensResult | null {
  const n = m.matches.length;
  if (tooSmall(n)) return null;
  const hers = m.matches.filter((x) => x.openedBy === 'received');
  const mine = m.matches.filter((x) => x.openedBy === 'sent');
  const herConv = tooSmall(hers.length) ? null : count(hers, gotNumber) / hers.length;
  const myConv = tooSmall(mine.length) ? null : count(mine, gotNumber) / mine.length;
  return {
    n,
    herCount: hers.length,
    myCount: mine.length,
    herShare: hers.length / n,
    herConv,
    myConv,
    ratio: herConv !== null && myConv ? rate(herConv, myConv) : null,
  };
}
