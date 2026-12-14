/** Formatting for tagline text: the report's helpers plus two phrasings only taglines use. */
import { int, num } from '../report/format';

export { int, num, pct } from '../report/format';

/** "1 in 12" for a rate. */
export function oneIn(x: number | null | undefined): string {
  if (x == null || !Number.isFinite(x) || x <= 0) return '–';
  const d = 1 / x;
  return `1 in ${d < 10 ? num(d, 1) : int(d)}`;
}

/** Relative change as "+42%" / "−18%", "new" for Infinity. */
export function signedPct(x: number | null | undefined): string {
  if (x == null || Number.isNaN(x)) return '–';
  if (x === Infinity) return 'new';
  const r = Math.round(x * 100);
  if (r === 0) return '±0%';
  return `${r > 0 ? '+' : '−'}${Math.abs(r)}%`;
}
