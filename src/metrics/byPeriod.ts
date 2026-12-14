import { count, rate, tooSmall } from '../lib/stats';
import { DAY } from '../lib/time';
import type { Match, Model } from '../model/types';
import { gotNumber, loc, replied } from './util';

export type PeriodRow = {
  label: string;
  matches: number;
  replied: number;
  replyRate: number | null;
  numbers: number;
  numberRate: number | null;
  partial: boolean;
};

export type ByPeriodResult = {
  n: number;
  years: (PeriodRow & { year: number })[];
  /** The last 9 calendar quarters, oldest first, ending with the quarter that holds asOf. */
  quarters: (PeriodRow & { year: number; q: number })[];
  /** Local date (YYYY-MM-DD) the partial current quarter runs to. */
  partialEnd: string;
};

function row(label: string, xs: Match[], partial: boolean): PeriodRow {
  const r = count(xs, replied);
  const num = count(xs, gotNumber);
  return { label, matches: xs.length, replied: r, replyRate: rate(r, xs.length), numbers: num, numberRate: rate(num, xs.length), partial };
}

export function byPeriod(m: Model): ByPeriodResult | null {
  if (tooSmall(m.matches.length)) return null;
  const l = loc(m);
  const asOfWall = new Date(l.wall(m.asOf));
  const curYear = asOfWall.getUTCFullYear();
  const curQ = Math.floor(asOfWall.getUTCMonth() / 3) + 1;
  // Partial unless asOf falls on the quarter's last local day.
  const qEnd = new Date(Date.UTC(curYear, curQ * 3, 1) - DAY);
  const quarterPartial = asOfWall.toISOString().slice(0, 10) !== qEnd.toISOString().slice(0, 10);
  const yearPartial = !(asOfWall.getUTCMonth() === 11 && asOfWall.getUTCDate() === 31);

  const byYear = new Map<number, Match[]>();
  const byQuarter = new Map<string, Match[]>();
  for (const x of m.matches) {
    const { year, q } = l.quarter(x.start);
    (byYear.get(year) ?? byYear.set(year, []).get(year)!).push(x);
    const k = `${year}-${q}`;
    (byQuarter.get(k) ?? byQuarter.set(k, []).get(k)!).push(x);
  }

  const years = [...byYear.keys()]
    .sort((a, b) => a - b)
    .map((year) => ({ year, ...row(String(year), byYear.get(year)!, year === curYear && yearPartial) }));

  const quarters: ByPeriodResult['quarters'] = [];
  for (let k = 8; k >= 0; k--) {
    const idx = curYear * 4 + (curQ - 1) - k;
    const year = Math.floor(idx / 4);
    const q = (idx % 4) + 1;
    const xs = byQuarter.get(`${year}-${q}`) ?? [];
    quarters.push({ year, q, ...row(`Q${q} ${year}`, xs, k === 0 && quarterPartial) });
  }
  return { n: m.matches.length, years, quarters, partialEnd: asOfWall.toISOString().slice(0, 10) };
}
