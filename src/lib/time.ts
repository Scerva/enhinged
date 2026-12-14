export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

const d2 = (s: string, i: number) => (s.charCodeAt(i) - 48) * 10 + (s.charCodeAt(i + 1) - 48);
const isDigit = (c: number) => c >= 48 && c <= 57;

/**
 * Parse an ISO 8601 timestamp to epoch ms. Accepts `T` or a space as the separator, optional
 * fractional seconds of any length, and `Z`, `±hh:mm`, `±hhmm` or no zone. No zone means UTC.
 * Returns NaN for anything unparseable.
 */
export function parseTs(raw: string | null | undefined): number {
  if (!raw) return NaN;
  const s = raw.trim();
  if (s.length < 16 || s[4] !== '-' || s[7] !== '-' || (s[10] !== 'T' && s[10] !== ' ') || s[13] !== ':') {
    const p = Date.parse(s);
    return p;
  }
  const year = d2(s, 0) * 100 + d2(s, 2);
  const month = d2(s, 5);
  const day = d2(s, 8);
  const hour = d2(s, 11);
  const minute = d2(s, 14);
  let i = 16;
  let second = 0;
  let ms = 0;
  if (s[i] === ':') {
    second = d2(s, i + 1);
    i += 3;
    if (s[i] === '.' || s[i] === ',') {
      i++;
      let scale = 100;
      while (i < s.length && isDigit(s.charCodeAt(i))) {
        ms += (s.charCodeAt(i) - 48) * scale;
        scale /= 10;
        i++;
      }
      ms = Math.floor(ms);
    }
  }
  let offsetMin = 0;
  const z = s.slice(i).trim();
  if (z === '' || z === 'Z' || z === 'z' || z === 'UTC' || z === '+00:00') {
    offsetMin = 0;
  } else {
    const m = /^([+-])(\d{2}):?(\d{2})?$/.exec(z);
    if (!m) return NaN;
    offsetMin = (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0));
  }
  const t = Date.UTC(year, month - 1, day, hour, minute, second, ms) - offsetMin * 60_000;
  return Number.isNaN(year + month + day + hour + minute + second) ? NaN : t;
}

export function parseDate(raw: string | null | undefined): Date | null {
  const t = parseTs(raw);
  return Number.isNaN(t) ? null : new Date(t);
}

/** Resolve an IANA zone, falling back to the runtime's zone when it's missing or invalid. */
export function resolveTimeZone(tz: string | null | undefined): string {
  if (tz) {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: tz });
      return tz;
    } catch {
      /* fall through */
    }
  }
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

/**
 * Converts UTC instants to "wall clock" instants: an epoch ms whose UTC fields read as the local
 * date and time in `tz`. Offsets are cached per 15-minute UTC bucket, so hundreds of thousands of
 * conversions stay cheap.
 */
export class Localizer {
  readonly tz: string;
  private fmt: Intl.DateTimeFormat;
  private cache = new Map<number, number>();

  constructor(tz: string) {
    this.tz = tz;
    this.fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
  }

  /** Offset of local time from UTC at instant `ms`, in ms. */
  offset(ms: number): number {
    const key = Math.floor(ms / 900_000);
    let off = this.cache.get(key);
    if (off === undefined) {
      const base = key * 900_000;
      const p: Record<string, number> = {};
      for (const part of this.fmt.formatToParts(new Date(base))) {
        if (part.type !== 'literal') p[part.type] = Number(part.value);
      }
      const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
      off = wall - base;
      this.cache.set(key, off);
    }
    return off;
  }

  /** Wall-clock ms: read with getUTC* methods. */
  wall(t: Date | number): number {
    const ms = typeof t === 'number' ? t : t.getTime();
    return ms + this.offset(ms);
  }

  hour(t: Date | number): number {
    return new Date(this.wall(t)).getUTCHours();
  }

  /** Local calendar day as an integer (days since 1970-01-01 in local time). */
  dayIndex(t: Date | number): number {
    return Math.floor(this.wall(t) / DAY);
  }

  /** Local calendar day as `YYYY-MM-DD`. */
  dayKey(t: Date | number): string {
    return new Date(this.wall(t)).toISOString().slice(0, 10);
  }

  year(t: Date | number): number {
    return new Date(this.wall(t)).getUTCFullYear();
  }

  /** Local quarter as { year, q } with q in 1..4. */
  quarter(t: Date | number): { year: number; q: number } {
    const d = new Date(this.wall(t));
    return { year: d.getUTCFullYear(), q: Math.floor(d.getUTCMonth() / 3) + 1 };
  }
}

const localizers = new Map<string, Localizer>();
export function localizer(tz: string): Localizer {
  let l = localizers.get(tz);
  if (!l) localizers.set(tz, (l = new Localizer(tz)));
  return l;
}

/** The instant `months` calendar months before `t` (UTC arithmetic, clamped to month end). */
export function monthsBefore(t: Date, months: number): Date {
  const d = new Date(t.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

/** Calendar months between two instants, as a fraction. */
export function monthsBetween(a: Date, b: Date): number {
  return (b.getTime() - a.getTime()) / (DAY * 30.436875);
}

export function dayIndexToKey(idx: number): string {
  return new Date(idx * DAY).toISOString().slice(0, 10);
}
