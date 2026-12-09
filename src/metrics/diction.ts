import { FILLERS, MISSPELLINGS } from '../config';
import type { Model } from '../model/types';
import { loc } from './util';

export type DictionSource = 'answers' | 'polls';
export type DictionHit = {
  term: string;
  kind: 'misspelling' | 'filler';
  /** Correct spelling, for misspellings. */
  fix?: string;
  /** Number of answers or poll options containing the term. */
  count: number;
  sources: DictionSource[];
  /** Local months (YYYY-MM) the hits were written in, oldest first. */
  months: string[];
  /** Distinct local days the hits were written on. */
  sessions: number;
  occurrences: { t: Date; source: DictionSource }[];
};
export type DictionResult = { n: number; hits: DictionHit[] };

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function diction(m: Model): DictionResult | null {
  const texts: { t: Date; source: DictionSource; text: string }[] = [
    ...m.prompts.map((p) => ({ t: p.t, source: 'answers' as const, text: p.answer })),
    ...m.polls.flatMap((p) => p.options.map((o) => ({ t: p.t, source: 'polls' as const, text: o }))),
  ];
  if (!texts.length) return null;
  const l = loc(m);
  const terms: [string, DictionHit['kind'], string | undefined][] = [
    ...Object.entries(MISSPELLINGS).map(([w, fix]) => [w, 'misspelling', fix] as [string, 'misspelling', string]),
    ...FILLERS.map((f) => [f, 'filler', undefined] as [string, 'filler', undefined]),
  ];
  const hits: DictionHit[] = [];
  for (const [term, kind, fix] of terms) {
    const re = new RegExp(`(^|[^\\p{L}\\p{N}])${esc(term)}(?=$|[^\\p{L}\\p{N}])`, 'iu');
    const occ = texts.filter((x) => re.test(x.text)).map(({ t, source }) => ({ t, source }));
    if (!occ.length) continue;
    occ.sort((a, b) => a.t.getTime() - b.t.getTime());
    hits.push({
      term,
      kind,
      fix,
      count: occ.length,
      sources: [...new Set(occ.map((o) => o.source))],
      months: [...new Set(occ.map((o) => l.dayKey(o.t).slice(0, 7)))],
      sessions: new Set(occ.map((o) => l.dayKey(o.t))).size,
      occurrences: occ,
    });
  }
  return hits.length ? { n: texts.length, hits } : null;
}
