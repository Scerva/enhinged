import type { MetricId, Results } from '../metrics';
import { monthYear } from '../report/format';
import { readout, seedOf } from '../taglines';
import { speak, type Voice } from '../taglines/voice';

/**
 * Metrics that may headline a share card, in the order they are offered; the first with a result is the default.
 * An allowlist on purpose: metrics whose copy quotes messages or prompts, or names cities, stay off it.
 */
export const HEADLINES = {
  funnel: 'Likes per number',
  replySpeed: 'Reply time',
  coldOpen: 'Openers answered',
  attendance: 'Hours in the app',
  doubleText: 'Double texts',
  whoOpens: '[He] [messages|message] first',
  dailyCap: 'Like limit',
  roses: 'Roses',
  trend: 'Year over year',
  spend: 'Money spent',
} as const satisfies Partial<Record<MetricId, string>>;

export type HeadlineId = keyof typeof HEADLINES;
export type Headline = { id: HeadlineId; chip: string; label: string; figure: string; text: string };
export type CardStat = { label: string; value: string };
export type CardData = { headline: Headline; stats: CardStat[]; period: string };

/** Every headline this export has enough data for, with the same line the report shows. */
export function headlines(r: Results, asOf: Date, voice: Voice): Headline[] {
  const rows = new Map(readout(r, seedOf(asOf, r), voice).rows.map((row) => [row.id, row]));
  return (Object.keys(HEADLINES) as HeadlineId[]).flatMap((id) => {
    const row = rows.get(id);
    return row ? [{ id, chip: speak(HEADLINES[id], voice), label: row.label, figure: row.figure, text: row.text }] : [];
  });
}

/** 940 → "940", 12,345 → "12.3K": four figures have to share one row. */
export function compact(n: number): string {
  return n < 10_000 ? n.toLocaleString('en-US') : n.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 1 });
}

export function cardStats(r: Results): CardStat[] {
  const f = r.funnel;
  if (!f) return [];
  return [
    { label: 'likes', value: compact(f.likes) },
    { label: 'matches', value: compact(f.matches) },
    { label: 'replies', value: compact(f.replied) },
    { label: 'numbers', value: compact(f.numbers) },
  ];
}

export function cardPeriod(first: Date, asOf: Date, tz: string): string {
  const [a, b] = [monthYear(first, tz), monthYear(asOf, tz)];
  return a === b ? a : `${a} – ${b}`;
}
