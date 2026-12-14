import { count, tooSmall } from '../lib/stats';
import type { Model } from '../model/types';
import { historyStart, windows, within } from './util';

export type MatchesPerMonthResult = {
  n: number;
  recent: number;
  /** null when the history doesn't reach back a full 24 months. */
  prior: number | null;
  recentCount: number;
  priorCount: number;
};

export function matchesPerMonth(m: Model): MatchesPerMonthResult | null {
  if (tooSmall(m.matches.length)) return null;
  const { recentStart, priorStart, end } = windows(m);
  const recentCount = count(m.matches, (x) => within(x.start, recentStart, end));
  const priorCount = count(m.matches, (x) => within(x.start, priorStart, recentStart));
  const coversPrior = historyStart(m).getTime() <= priorStart.getTime() + 31 * 86_400_000;
  return {
    n: m.matches.length,
    recent: recentCount / 12,
    prior: coversPrior ? priorCount / 12 : null,
    recentCount,
    priorCount,
  };
}
