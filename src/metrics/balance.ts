import { bucket, count, median, tooSmall, type RateBucket } from '../lib/stats';
import type { Model } from '../model/types';
import { gotNumber } from './util';

export type BalanceResult = {
  n: number;
  /** Median nSent / nRecv among matches where she wrote. */
  ratio: number;
  /** ≤0.8, 0.8–1.25, 1.25–2, >2 */
  buckets: RateBucket[];
  /** "Even" chats: 0.8–1.25. */
  evenPct: number | null;
  /** "Heavy" chats: over 2×. */
  heavyPct: number | null;
  heavyCount: number;
  heavyNumbers: number;
};

const EDGES: [string, number][] = [
  ['under 0.8×', 0.8],
  ['0.8–1.25×', 1.25],
  ['1.25–2×', 2],
  ['over 2×', Infinity],
];

export function balance(m: Model): BalanceResult | null {
  const xs = m.matches.filter((x) => x.nRecv > 0);
  if (tooSmall(xs.length)) return null;
  const r = (x: (typeof xs)[number]) => x.nSent / x.nRecv;
  let lo = -Infinity;
  const buckets = EDGES.map(([label, hi]) => {
    const inB = xs.filter((x) => r(x) > lo && r(x) <= hi);
    lo = hi;
    return bucket(label, inB.length, count(inB, gotNumber));
  });
  return {
    n: xs.length,
    ratio: median(xs.map(r))!,
    buckets,
    evenPct: buckets[1].rate,
    heavyPct: buckets[3].rate,
    heavyCount: buckets[3].n,
    heavyNumbers: buckets[3].hits,
  };
}
