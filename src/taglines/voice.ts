/**
 * Who a report is written to and about. Lines are written with tokens instead of pronouns, so one line works
 * whoever the matches are:
 *
 * - `[he]`, `[him]`, `[his]` and `[hers]` become the matches' pronoun. Capitalize the token to capitalize the word.
 *   The spellings are the ones that tell the four forms apart: "her" is both "him" and "his".
 * - `[starts|start]` picks the verb: first after he or she, second after they.
 */
export type Gender = 'woman' | 'man' | 'nonbinary';
export type Orientation = 'straight' | 'gay' | 'bisexual' | 'other';
export type Pronoun = 'she' | 'he' | 'they';

export type Voice = {
  /** Women get the lines in a tier's `women` list; everyone else gets `lines`. */
  women: boolean;
  /** What to call the people this person matches with. */
  match: Pronoun;
};

/** For anyone who skips the questions. */
export const NEUTRAL: Voice = { women: false, match: 'they' };

export function voiceOf(gender: Gender, orientation: Orientation): Voice {
  const women = gender === 'woman';
  if (gender === 'nonbinary' || (orientation !== 'straight' && orientation !== 'gay')) return { women, match: 'they' };
  const matchesAreWomen = women === (orientation === 'gay');
  return { women, match: matchesAreWomen ? 'she' : 'he' };
}

const FORMS: Record<Pronoun, Record<string, string>> = {
  she: { he: 'she', him: 'her', his: 'her', hers: 'hers' },
  he: { he: 'he', him: 'him', his: 'his', hers: 'his' },
  they: { he: 'they', him: 'them', his: 'their', hers: 'theirs' },
};

/** Resolve the tokens in a template. Run it before filling placeholders, whose values may hold brackets of their own. */
export function speak(template: string, { match }: Voice): string {
  return template.replace(/\[([^\]|]+)(?:\|([^\]]+))?\]/g, (whole, a: string, b?: string) => {
    if (b !== undefined) return match === 'they' ? b : a;
    const word = FORMS[match][a.toLowerCase()];
    if (!word) return whole;
    return /^[A-Z]/.test(a) ? word[0].toUpperCase() + word.slice(1) : word;
  });
}
