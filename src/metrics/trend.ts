import { count, tooSmall } from '../lib/stats';
import { monthsBetween } from '../lib/time';
import type { Model } from '../model/types';
import { gotNumber, historyStart, windows, within } from './util';

export type TrendResult = {
  n: number;
  recentMatches: number;
  priorMatches: number;
  recentNumbers: number;
  priorNumbers: number;
  recentRate: number;
  priorRate: number;
  /** (recent − prior) / prior. Infinity when prior is 0 and recent isn't. */
  rel: number;
  recentLikes: number;
  priorLikes: number;
  /** Likes per number; null when there were no numbers. */
  recentLPN: number | null;
  priorLPN: number | null;
};

export function trend(m: Model): TrendResult | null {
  if (monthsBetween(historyStart(m), m.asOf) < 15) return null;
  const { recentStart, priorStart, end } = windows(m);
  const recent = m.matches.filter((x) => within(x.start, recentStart, end));
  const prior = m.matches.filter((x) => within(x.start, priorStart, recentStart));
  if (tooSmall(recent.length) || tooSmall(prior.length)) return null;
  const recentNumbers = count(recent, gotNumber);
  const priorNumbers = count(prior, gotNumber);
  const recentRate = recentNumbers / recent.length;
  const priorRate = priorNumbers / prior.length;
  const rel = priorRate > 0 ? (recentRate - priorRate) / priorRate : recentRate > 0 ? Infinity : 0;
  const recentLikes = count(m.likes, (x) => within(x.t, recentStart, end));
  const priorLikes = count(m.likes, (x) => within(x.t, priorStart, recentStart));
  return {
    n: recent.length + prior.length,
    recentMatches: recent.length,
    priorMatches: prior.length,
    recentNumbers,
    priorNumbers,
    recentRate,
    priorRate,
    rel,
    recentLikes,
    priorLikes,
    recentLPN: recentNumbers ? recentLikes / recentNumbers : null,
    priorLPN: priorNumbers ? priorLikes / priorNumbers : null,
  };
}
