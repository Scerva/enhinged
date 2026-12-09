import { bucket, count, median, tooSmall, type RateBucket } from '../lib/stats';
import type { Model } from '../model/types';
import { replied } from './util';

export type StockOpener = { text: string; uses: number; replies: number; rate: number };

export type OpenersResult = {
  /** Matches the user opened. */
  n: number;
  replied: number;
  replyRate: number;
  /** ≤15, 16–40, 41–80, >80 characters. */
  buckets: RateBucket[];
  shortRate: number | null;
  longRate: number | null;
  medianLen: number;
  /** Openers used three or more times (lowercased, trimmed). */
  stock: StockOpener[];
  /** The stock opener with the lowest reply rate below the overall rate, if any. */
  worstStock: StockOpener | null;
};

const EDGES: [string, number][] = [
  ['15 characters or fewer', 15],
  ['16–40 characters', 40],
  ['41–80 characters', 80],
  ['over 80 characters', Infinity],
];

export const openerLength = (s: string) => [...s.trim()].length;

export function openers(m: Model): OpenersResult | null {
  const xs = m.matches.filter((x) => x.openedBy === 'sent');
  if (tooSmall(xs.length)) return null;
  const nReplied = count(xs, replied);
  const replyRate = nReplied / xs.length;

  let lo = -Infinity;
  const buckets = EDGES.map(([label, hi]) => {
    const inB = xs.filter((x) => openerLength(x.opener!) > lo && openerLength(x.opener!) <= hi);
    lo = hi;
    return bucket(label, inB.length, count(inB, replied));
  });

  const groups = new Map<string, { uses: number; replies: number; variants: Map<string, number> }>();
  for (const x of xs) {
    const original = x.opener!.trim();
    const key = original.toLowerCase();
    if (!key) continue;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { uses: 0, replies: 0, variants: new Map() }));
    g.uses++;
    if (replied(x)) g.replies++;
    g.variants.set(original, (g.variants.get(original) ?? 0) + 1);
  }
  const stock: StockOpener[] = [];
  for (const g of groups.values()) {
    if (g.uses < 3) continue;
    // Display the most common spelling; Map keeps first-seen order for ties.
    let text = '';
    let best = 0;
    for (const [v, c] of g.variants) if (c > best) [text, best] = [v, c];
    stock.push({ text, uses: g.uses, replies: g.replies, rate: g.replies / g.uses });
  }
  stock.sort((a, b) => b.uses - a.uses || a.text.localeCompare(b.text));
  const worstStock =
    stock.filter((s) => s.rate < replyRate).sort((a, b) => a.rate - b.rate || b.uses - a.uses || a.text.localeCompare(b.text))[0] ?? null;

  return {
    n: xs.length,
    replied: nReplied,
    replyRate,
    buckets,
    shortRate: buckets[0].rate,
    longRate: buckets[3].rate,
    medianLen: median(xs.map((x) => openerLength(x.opener!)))!,
    stock,
    worstStock,
  };
}
