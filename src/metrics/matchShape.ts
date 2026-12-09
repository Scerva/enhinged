import { count, mean, median, tooSmall } from '../lib/stats';
import { DAY } from '../lib/time';
import type { Model } from '../model/types';

export type MatchShapeResult = {
  n: number;
  herFirstShare: number;
  deadShare: number;
  medianMsgs: number;
  share10plus: number;
  sameDayShare: number;
  weekPlusShare: number;
  /** Mean messages sent and received per match. */
  sentPerMatch: number;
  recvPerMatch: number;
};

export function matchShape(m: Model): MatchShapeResult | null {
  const xs = m.matches;
  const n = xs.length;
  if (tooSmall(n)) return null;
  const span = (x: (typeof xs)[number]) => x.end.getTime() - x.start.getTime();
  return {
    n,
    herFirstShare: count(xs, (x) => x.openedBy === 'received') / n,
    deadShare: count(xs, (x) => x.nRecv === 0) / n,
    medianMsgs: median(xs.map((x) => x.msgs.length))!,
    share10plus: count(xs, (x) => x.msgs.length >= 10) / n,
    sameDayShare: count(xs, (x) => span(x) < DAY) / n,
    weekPlusShare: count(xs, (x) => span(x) >= 7 * DAY) / n,
    sentPerMatch: mean(xs.map((x) => x.nSent))!,
    recvPerMatch: mean(xs.map((x) => x.nRecv))!,
  };
}
