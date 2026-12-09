import type { Model } from '../model/types';

export type StartersResult = { n: number; tips: number; topics: string[] };

/** "Ask about their trip to Lisbon" → "trip to Lisbon" */
export function topicOf(tip: string): string {
  return tip
    .trim()
    .replace(/^(ask|compare|recommend|suggest|swap|share|trade|talk)\b\s*/i, '')
    .replace(/^(them|her|him)\s+/i, '')
    .replace(/^(about|for|on|over|with)\s+/i, '')
    .replace(/^(their|your|his|her|a|an|the|some)\s+/i, '')
    .replace(/[\s.!?]+$/, '')
    .trim();
}

export function starters(m: Model): StartersResult | null {
  const seen = new Set<string>();
  const topics: string[] = [];
  let tips = 0;
  for (const row of m.starters) {
    for (const tip of row.tips) {
      tips++;
      const t = topicOf(tip);
      if (!t || seen.has(t.toLowerCase())) continue;
      seen.add(t.toLowerCase());
      topics.push(t);
    }
  }
  return topics.length ? { n: topics.length, tips, topics } : null;
}
