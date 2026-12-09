import { bucket, count, tooSmall, type RateBucket } from '../lib/stats';
import { peakWindow, windowLabel } from '../lib/hours';
import type { Model } from '../model/types';
import { loc, replied } from './util';

export type DayPart = RateBucket & { key: 'morning' | 'afternoon' | 'evening' | 'late' };

export type TimingResult = {
  n: number;
  swipeCount: number;
  herCount: number;
  /** 24 shares, local hour 0–23. */
  swipeShare: number[];
  herShare: number[];
  /** Σ min(swipeShare_h, herShare_h) */
  overlap: number;
  swipeStart: number;
  herStart: number;
  /** e.g. "6–9 a.m." */
  swipeWindow: string;
  herWindow: string;
  /** Share of swipes / her messages inside the respective peak window. */
  swipePeak: number;
  herPeak: number;
  /** Opener reply rate by local hour the match started (user-opened only). */
  parts: DayPart[];
  best: DayPart | null;
  worst: DayPart | null;
};

const PARTS: [DayPart['key'], string, (h: number) => boolean][] = [
  ['morning', 'before noon', (h) => h >= 6 && h < 12],
  ['afternoon', 'from noon to 6 p.m.', (h) => h >= 12 && h < 18],
  ['evening', 'from 6 to 10 p.m.', (h) => h >= 18 && h < 22],
  ['late', 'after 10 p.m.', (h) => h >= 22 || h < 6],
];

export function timing(m: Model): TimingResult | null {
  const l = loc(m);
  const swipe = new Array<number>(24).fill(0);
  const her = new Array<number>(24).fill(0);
  for (const x of m.likes) swipe[l.hour(x.t)]++;
  for (const t of m.skips) swipe[l.hour(t)]++;
  for (const x of m.matches) for (const msg of x.msgs) if (msg.dir === 'received') her[l.hour(msg.t)]++;
  const swipeCount = swipe.reduce((a, b) => a + b, 0);
  const herCount = her.reduce((a, b) => a + b, 0);
  if (tooSmall(swipeCount) || tooSmall(herCount)) return null;

  const swipeShare = swipe.map((c) => c / swipeCount);
  const herShare = her.map((c) => c / herCount);
  let overlap = 0;
  for (let h = 0; h < 24; h++) overlap += Math.min(swipeShare[h], herShare[h]);
  const sw = peakWindow(swipeShare);
  const hw = peakWindow(herShare);

  const mine = m.matches.filter((x) => x.openedBy === 'sent');
  const parts: DayPart[] = PARTS.map(([key, label, test]) => {
    const xs = mine.filter((x) => test(l.hour(x.start)));
    return { key, ...bucket(label, xs.length, count(xs, replied)) };
  });
  const ranked = parts.filter((p) => p.n > 0).sort((a, b) => b.rate! - a.rate! || b.n - a.n);
  const best = ranked.length >= 2 ? ranked[0] : null;
  const worst = ranked.length >= 2 ? [...ranked].sort((a, b) => a.rate! - b.rate! || b.n - a.n)[0] : null;

  return {
    n: swipeCount,
    swipeCount,
    herCount,
    swipeShare,
    herShare,
    overlap,
    swipeStart: sw.start,
    herStart: hw.start,
    swipeWindow: windowLabel(sw.start),
    herWindow: windowLabel(hw.start),
    swipePeak: sw.sum,
    herPeak: hw.sum,
    parts,
    best,
    worst,
  };
}
