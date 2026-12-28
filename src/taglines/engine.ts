/**
 * Tagline engine. Each metric has a bank of lines grouped into tiers; the first tier whose test
 * passes is used, and a line is picked from it with a seeded hash so a given report always shows
 * the same line, while two different exports with the same numbers usually don't.
 *
 * Lines are templates: `{name}` is replaced with `vars(result)[name]`, and `[he]`-style tokens with the matches'
 * pronoun (see voice.ts).
 */

import { speak, type Voice } from './voice';

export type Vars = Record<string, string | number>;

/** `women` replaces `lines` when the report is for a woman. */
export type Tier<R> = { when: (r: R) => boolean; lines: string[]; women: string[] };

export type Bank<R> = {
  /** Short row label in the readout. */
  label: string;
  /** The single figure shown beside the label. */
  figure: (r: R) => string;
  vars: (r: R) => Vars;
  tiers: Tier<R>[];
};

export const bank = <R>(b: Bank<R>): Bank<R> => b;

/** FNV-1a, 32-bit. */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function fill(template: string, vars: Vars): string {
  return tidy(template.replace(/\{(\w+)\}/g, (whole, k: string) => (k in vars ? String(vars[k]) : whole)));
}

/** "1 chats" → "1 chat", "1 replies" → "1 reply"; "p.m.." → "p.m.". */
export function tidy(s: string): string {
  return s
    .replace(/(?<![\d.,])1 ([a-z]+)\b/g, (whole, w: string) => {
      if (w === 'times') return 'once';
      if (/ies$/.test(w)) return `1 ${w.slice(0, -3)}y`;
      if (/(ch|sh|ss|x)es$/.test(w)) return `1 ${w.slice(0, -2)}`;
      if (/[^s]s$/.test(w)) return `1 ${w.slice(0, -1)}`;
      return whole;
    })
    .replace(/\.\.(?!\.)/g, '.')
    .replace(/\.([?!])/g, '$1');
}

export function placeholders(template: string): string[] {
  return [...template.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
}

export function pickLine<R>(b: Bank<R>, r: R, seed: string, voice: Voice): { tier: number; text: string } | null {
  const tier = b.tiers.findIndex((t) => t.when(r));
  if (tier < 0) return null;
  const lines = voice.women ? b.tiers[tier].women : b.tiers[tier].lines;
  const line = lines[hash(`${seed}:${tier}`) % lines.length];
  return { tier, text: fill(speak(line, voice), b.vars(r)) };
}

export const lineCount = (b: Bank<never>) => b.tiers.reduce((s, t) => s + t.lines.length, 0);
