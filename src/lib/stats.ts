import { MIN_N } from '../config';

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function mean(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  let sum = 0;
  for (const v of values) sum += v;
  return sum / values.length;
}

/** num / den, or null when den is 0. */
export function rate(num: number, den: number): number | null {
  return den > 0 ? num / den : null;
}

/** True when a denominator is too small to report. */
export function tooSmall(n: number): boolean {
  return n < MIN_N;
}

export function count<T>(xs: readonly T[], pred: (x: T) => boolean): number {
  let c = 0;
  for (const x of xs) if (pred(x)) c++;
  return c;
}

/** A bucket of matches with the share that ended in a number (or any other success). */
export type RateBucket = { label: string; n: number; hits: number; rate: number | null };

export function bucket(label: string, n: number, hits: number): RateBucket {
  return { label, n, hits, rate: rate(hits, n) };
}
