import { count, tooSmall } from '../lib/stats';
import type { Model } from '../model/types';

export type LastWordResult = { n: number; share: number; count: number; total: number };

export function lastWord(m: Model): LastWordResult | null {
  const total = m.matches.length;
  if (tooSmall(total)) return null;
  const c = count(m.matches, (x) => x.msgs[x.msgs.length - 1].dir === 'sent');
  return { n: total, share: c / total, count: c, total };
}
