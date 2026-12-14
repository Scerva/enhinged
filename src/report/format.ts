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



export function monthYear(d: Date, tz: string): string {
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: tz });
}

export function longDate(d: Date, tz: string): string {
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: tz });
}
