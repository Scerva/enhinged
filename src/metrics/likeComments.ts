import { count, tooSmall } from '../lib/stats';
import type { Model } from '../model/types';

export type LikeCommentsResult = { n: number; commented: number; share: number };

export function likeComments(m: Model): LikeCommentsResult | null {
  const n = m.likes.length;
  if (tooSmall(n)) return null;
  const commented = count(m.likes, (x) => x.comment !== null);
  return { n, commented, share: commented / n };
}
