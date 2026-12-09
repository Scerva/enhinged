import { count, median } from '../lib/stats';
import { HOUR } from '../lib/time';
import type { Model } from '../model/types';
import { gotNumber } from './util';

export type NumberMomentResult = {
  n: number;
  /** Median message index of her number, rounded. */
  i: number;
  /** Median hours from match start to her number. */
  hours: number;
  /** Matches that reached `i` messages. */
  reached: number;
  /** Of those, the share that got a number. */
  pct: number;
};

/** Only reported with ten or more numbers. */
export function numberMoment(m: Model): NumberMomentResult | null {
  const xs = m.matches.filter(gotNumber);
  if (xs.length < 10) return null;
  const i = Math.round(median(xs.map((x) => x.number!.i))!);
  const hours = median(xs.map((x) => (x.number!.t.getTime() - x.start.getTime()) / HOUR))!;
  const far = m.matches.filter((x) => x.msgs.length >= i);
  return { n: xs.length, i, hours, reached: far.length, pct: count(far, gotNumber) / far.length };
}
