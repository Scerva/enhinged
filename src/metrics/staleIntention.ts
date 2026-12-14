import { STALE_INTENTION_RE } from '../config';
import type { Model } from '../model/types';

export type StaleIntentionResult = { n: number; text: string };

export function staleIntention(m: Model): StaleIntentionResult | null {
  const text = m.user.datingIntention;
  return text && STALE_INTENTION_RE.test(text) ? { n: 1, text } : null;
}
