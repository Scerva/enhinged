import { bucket, count, median, tooSmall, type RateBucket } from '../lib/stats';
import type { Model } from '../model/types';
import { gotNumber } from './util';

export type ReplySpeedResult = {
  n: number;
  /** Median of every received→sent turn-switch latency, pooled across matches. */
  medianH: number;
  /** ≤0.5h, 0.5–2h, 2–8h, 8–24h, >24h by each match's own median latency. */
  buckets: RateBucket[];
  fast: RateBucket;
  slow: RateBucket;
  fastPct: number | null;
  slowPct: number | null;
};

const EDGES: [string, number][] = [
  ['≤30 min', 0.5],
  ['30 min–2 hours', 2],
  ['2–8 hours', 8],
  ['8–24 hours', 24],
  ['over a day', Infinity],
];

export function replySpeed(m: Model): ReplySpeedResult | null {
  const xs = m.matches.filter((x) => x.myLatencyMedianH !== undefined);
  if (tooSmall(xs.length)) return null;
  const all = xs.flatMap((x) => x.latenciesH);
  let lo = -Infinity;
  const buckets = EDGES.map(([label, hi]) => {
    const inB = xs.filter((x) => x.myLatencyMedianH! > lo && x.myLatencyMedianH! <= hi);
    lo = hi;
    return bucket(label, inB.length, count(inB, gotNumber));
  });
  const fastN = buckets[0].n + buckets[1].n;
  const fast = bucket('within two hours', fastN, buckets[0].hits + buckets[1].hits);
  const slow = buckets[4];
  return { n: xs.length, medianH: median(all)!, buckets, fast, slow, fastPct: fast.rate, slowPct: slow.rate };
}
