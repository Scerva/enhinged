import type { Model } from '../model/types';
import { openers } from './openers';

export type ColdOpenResult = { n: number; replied: number; pct: number };

/** Reply rate on chats the user started. */
export function coldOpen(m: Model): ColdOpenResult | null {
  const o = openers(m);
  return o ? { n: o.n, replied: o.replied, pct: o.replyRate } : null;
}
