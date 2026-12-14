/** Formatting for the report. Every function takes null and returns an en dash for it. */

const DASH = '–';

export function pct(x: number | null | undefined, digits = 0): string {
  if (x == null || !Number.isFinite(x)) return DASH;
  return `${(x * 100).toFixed(digits)}%`;
}

export function int(x: number | null | undefined): string {
  if (x == null || !Number.isFinite(x)) return DASH;
  return Math.round(x).toLocaleString('en-US');
}

export function num(x: number | null | undefined, digits = 1): string {
  if (x == null || !Number.isFinite(x)) return DASH;
  return x.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

/** "1 in 12" for a rate; rounds the denominator. */
export function oneIn(x: number | null | undefined): string {
  if (x == null || !Number.isFinite(x) || x <= 0) return DASH;
  const d = 1 / x;
  return `1 in ${d < 10 ? num(d, 1) : int(d)}`;
}

/** Relative change as "+42%" / "−18%", "new" for Infinity. */
export function signedPct(x: number | null | undefined): string {
  if (x == null || Number.isNaN(x)) return DASH;
  if (x === Infinity) return 'new';
  const r = Math.round(x * 100);
  if (r === 0) return '±0%';
  return `${r > 0 ? '+' : '−'}${Math.abs(r)}%`;
}

/** Percentage-point difference between two rates: "+4.2 pts". */
export function pts(a: number | null | undefined, b: number | null | undefined): string {
  if (a == null || b == null) return DASH;
  const d = (a - b) * 100;
  if (Math.abs(d) < 0.05) return '±0 pts';
  return `${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(1)} pts`;
}

export function monthYear(d: Date, tz: string): string {
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: tz });
}

export function longDate(d: Date, tz: string): string {
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: tz });
}
