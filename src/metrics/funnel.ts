import { count, rate, tooSmall } from '../lib/stats';
import type { Model } from '../model/types';
import { hasNumber, replied } from './util';

export type FunnelResult = {
  n: number;
  likes: number;
  skips: number;
  seen: number;
  /** null when fewer than MIN_N profiles were seen. */
  likeRate: number | null;
  matches: number;
  matchesPer100Likes: number | null;
  replied: number;
  replyRate: number;
  /** Matches where either side shared a number. */
  numbers: number;
  /** Of those, matches where the user gave theirs. A chat where both did counts in `gave` and `got`. */
  gave: number;
  /** Matches where the match gave theirs. */
  got: number;
  numberRate: number;
  likesPerNumber: number | null;
  numberRateOfReplied: number | null;
};

export function funnel(m: Model): FunnelResult | null {
  const matches = m.matches.length;
  if (tooSmall(matches)) return null;
  const likes = m.likes.length;
  const skips = m.skips.length;
  const seen = likes + skips;
  const nReplied = count(m.matches, replied);
  const numbers = count(m.matches, hasNumber);
  return {
    n: matches,
    likes,
    skips,
    seen,
    likeRate: tooSmall(seen) ? null : likes / seen,
    matches,
    matchesPer100Likes: likes ? (matches / likes) * 100 : null,
    replied: nReplied,
    replyRate: nReplied / matches,
    numbers,
    gave: count(m.matches, (x) => !!x.number?.gave),
    got: count(m.matches, (x) => !!x.number?.got),
    numberRate: numbers / matches,
    likesPerNumber: numbers ? likes / numbers : null,
    numberRateOfReplied: tooSmall(nReplied) ? null : rate(numbers, nReplied),
  };
}
