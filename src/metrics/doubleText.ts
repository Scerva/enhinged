import { DOUBLE_TEXT_GAP_H } from '../config';
import { tooSmall } from '../lib/stats';
import { HOUR } from '../lib/time';
import type { Model } from '../model/types';

export type DoubleTextResult = {
  n: number;
  /** Sent messages following one of the user's own after more than six hours of silence. */
  count: number;
  /** Of those, how many were followed by a received message. */
  revived: number;
  /** revived / count; null when count < MIN_N. */
  reviveRate: number | null;
  /** Share of matches with at least one double text. */
  matchShare: number;
};

export function doubleText(m: Model): DoubleTextResult | null {
  const n = m.matches.length;
  if (tooSmall(n)) return null;
  let c = 0;
  let revived = 0;
  let withAny = 0;
  for (const x of m.matches) {
    let any = false;
    for (let k = 1; k < x.msgs.length; k++) {
      const cur = x.msgs[k];
      const prev = x.msgs[k - 1];
      if (cur.dir !== 'sent' || prev.dir !== 'sent') continue;
      if ((cur.t.getTime() - prev.t.getTime()) / HOUR <= DOUBLE_TEXT_GAP_H) continue;
      c++;
      any = true;
      if (x.msgs[k + 1]?.dir === 'received') revived++;
    }
    if (any) withAny++;
  }
  return { n, count: c, revived, reviveRate: tooSmall(c) ? null : revived / c, matchShare: withAny / n };
}
