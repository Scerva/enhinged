import type { Model } from '../model/types';

export type Recurring = { text: string; count: number };
export type ArchiveResult = {
  n: number;
  prompts: number;
  media: number;
  /** Answers written three or more times, after normalizing. */
  recurringAnswers: Recurring[];
  /** Capitalized words used mid-sentence three or more times across answers and poll options. */
  recurringNames: Recurring[];
};

export const normalizeAnswer = (s: string) =>
  s
    .toLowerCase()
    .replace(/\bor whatever\b/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const NOT_NAMES = new Set(['I', "I'm", 'I’m', "I'll", 'I’ll', "I've", 'I’ve', "I'd", 'I’d', 'OK', 'Ok']);

/** Capitalized tokens that don't start a sentence. */
export function capitalizedWords(text: string): string[] {
  const out: string[] = [];
  const re = /[\p{L}\p{N}][\p{L}\p{N}'’&-]*/gu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const w = m[0].replace(/['’]s$/, '');
    if (!/^\p{Lu}/u.test(w) || NOT_NAMES.has(w)) continue;
    const before = text.slice(0, m.index).trimEnd();
    if (before === '' || /[.!?:\n"“(]$/.test(before)) continue;
    out.push(w);
  }
  return out;
}

export function archive(m: Model): ArchiveResult | null {
  if (!m.prompts.length && !m.media.length) return null;

  const groups = new Map<string, { count: number; variants: Map<string, number> }>();
  for (const p of m.prompts) {
    const key = normalizeAnswer(p.answer);
    if (!key) continue;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { count: 0, variants: new Map() }));
    g.count++;
    const v = p.answer.trim();
    g.variants.set(v, (g.variants.get(v) ?? 0) + 1);
  }
  const recurringAnswers: Recurring[] = [];
  for (const g of groups.values()) {
    if (g.count < 3) continue;
    let text = '';
    let best = 0;
    for (const [v, c] of g.variants) if (c > best) [text, best] = [v, c];
    recurringAnswers.push({ text, count: g.count });
  }
  recurringAnswers.sort((a, b) => b.count - a.count || a.text.localeCompare(b.text));

  const names = new Map<string, number>();
  const texts = [...m.prompts.map((p) => p.answer), ...m.polls.flatMap((p) => p.options)];
  for (const t of texts) for (const w of capitalizedWords(t)) names.set(w, (names.get(w) ?? 0) + 1);
  const recurringNames = [...names.entries()]
    .filter(([, c]) => c >= 3)
    .map(([text, c]) => ({ text, count: c }))
    .sort((a, b) => b.count - a.count || a.text.localeCompare(b.text));

  return { n: m.prompts.length + m.media.length, prompts: m.prompts.length, media: m.media.length, recurringAnswers, recurringNames };
}
