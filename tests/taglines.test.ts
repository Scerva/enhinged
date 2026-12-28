import { describe, expect, it } from 'vitest';
import { PERSONAS, personaFiles } from '../scripts/personas';
import { zipFiles } from '../scripts/makeFixture';
import { METRICS, runMetrics, type MetricId, type Results } from '../src/metrics';
import { buildModel } from '../src/model/buildModel';
import { loadExport } from '../src/parse/loadExport';
import { BANKS } from '../src/taglines/banks';
import { COMBOS, pickCombos } from '../src/taglines/combos';
import { fill, lineCount, placeholders, tidy, type Bank } from '../src/taglines/engine';
import { readout, seedOf } from '../src/taglines';
import { speak, voiceOf, type Voice } from '../src/taglines/voice';

const HER: Voice = { women: false, match: 'she' };
const VOICES: Voice[] = [true, false].flatMap((women) => (['she', 'he', 'they'] as const).map((match) => ({ women, match })));
const every = [
  ...Object.values(BANKS).flatMap((b) => [b.label, ...(b as Bank<never>).tiers.flatMap((t) => [...t.lines, ...t.women])]),
  ...COMBOS.flatMap((c) => [...c.lines, ...c.women]),
];

const all: { slug: string; r: Results; asOf: Date }[] = [];
async function personas() {
  if (!all.length)
    for (const p of PERSONAS) {
      const m = buildModel(await loadExport(await zipFiles(personaFiles(p))));
      all.push({ slug: p.slug, r: runMetrics(m), asOf: m.asOf });
    }
  return all;
}

describe('tagline banks', () => {
  it('has a bank for every metric, each with 50 or more lines', () => {
    expect(Object.keys(BANKS).sort()).toEqual(Object.keys(METRICS).sort());
    for (const [id, b] of Object.entries(BANKS)) expect(lineCount(b as Bank<never>), id).toBeGreaterThanOrEqual(50);
  });

  it('fills every placeholder of every line, for every metric the personas produce', async () => {
    const covered = new Set<MetricId>();
    for (const { r } of await personas()) {
      for (const id of Object.keys(BANKS) as MetricId[]) {
        const v = r[id];
        if (v == null) continue;
        covered.add(id);
        const b = BANKS[id] as unknown as Bank<typeof v>;
        const vars = b.vars(v);
        for (const t of b.tiers) for (const line of [...t.lines, ...t.women]) {
          for (const k of placeholders(line)) expect(vars, `${id}: ${line}`).toHaveProperty(k);
          expect(fill(line, vars)).not.toMatch(/\{\w+\}|undefined|NaN/);
        }
      }
    }
    expect([...covered].sort()).toEqual(Object.keys(BANKS).sort());
  }, 60_000);

  it('counts days under the like limit as the rest of the days at it', () => {
    const vars = BANKS.dailyCap.vars({ n: 100, cap: 8, firstDay: '2026-01-01', cappedDays: 5, pct: 0.05 });
    expect(fill('{pct} at, {under} under', vars)).toBe('5% at, 95% under');
  });

  it('says that who-opens rates are number rates, so they are not read as the share beside them', () => {
    const lines = [...BANKS.whoOpens.tiers.flatMap((t) => [...t.lines, ...t.women]), ...COMBOS.find((c) => c.id === 'let-her-open')!.lines];
    const rates = lines.filter((l) => /\{(her|my)Conv\}/.test(l));
    expect(rates.length).toBeGreaterThan(0);
    for (const l of rates) expect(l).toContain('number');
  });

  it('never repeats a line within a bank', () => {
    for (const [id, b] of Object.entries(BANKS)) {
      const lines = (b as Bank<never>).tiers.flatMap((t) => [...t.lines, ...t.women]);
      expect(new Set(lines).size, id).toBe(lines.length);
    }
  });
});

describe('combos', () => {
  it('fill cleanly and never pick two lines leaning on the same metric', async () => {
    const fired = new Set<string>();
    for (const { r, asOf } of await personas()) {
      for (const voice of VOICES) for (const c of pickCombos(r, seedOf(asOf, r), voice)) expect(c.text).not.toMatch(/\{\w+\}|\[|undefined|NaN|null/);
      const picked = pickCombos(r, seedOf(asOf, r), HER);
      for (const c of picked) {
        fired.add(c.id);
        expect(c.text).not.toMatch(/\{\w+\}|undefined|NaN|null/);
      }
      const uses = picked.flatMap((c) => COMBOS.find((x) => x.id === c.id)!.uses).filter((u) => u !== 'funnel');
      expect(new Set(uses).size).toBe(uses.length);
    }
    expect(fired.size).toBeGreaterThanOrEqual(12);
  }, 60_000);

  it('is stable for one export and varies across exports', async () => {
    const ps = await personas();
    const a = readout(ps[0].r, seedOf(ps[0].asOf, ps[0].r), HER);
    expect(readout(ps[0].r, seedOf(ps[0].asOf, ps[0].r), HER)).toEqual(a);
    expect(readout(ps[0].r, 'other seed', HER).rows.map((x) => x.text)).not.toEqual(a.rows.map((x) => x.text));
  }, 60_000);
});

describe('voice', () => {
  it('follows gender and orientation', () => {
    expect(voiceOf('woman', 'straight')).toEqual({ women: true, match: 'he' });
    expect(voiceOf('woman', 'gay')).toEqual({ women: true, match: 'she' });
    expect(voiceOf('man', 'straight')).toEqual({ women: false, match: 'she' });
    expect(voiceOf('man', 'gay')).toEqual({ women: false, match: 'he' });
    expect(voiceOf('woman', 'bisexual')).toEqual({ women: true, match: 'they' });
    expect(voiceOf('nonbinary', 'straight')).toEqual({ women: false, match: 'they' });
  });

  it('agrees pronouns and verbs, and leaves other brackets alone', () => {
    const line = '[He] [writes|write] to [him] about [his] dog and [hers]. [he][’s|’re] in. [number]';
    const say = (match: Voice['match']) => speak(line, { women: true, match });
    expect(say('she')).toBe('She writes to her about her dog and hers. she’s in. [number]');
    expect(say('he')).toBe('He writes to him about his dog and his. he’s in. [number]');
    expect(say('they')).toBe('They write to them about their dog and theirs. they’re in. [number]');
  });

  it('never writes a pronoun for a match outside a token', () => {
    for (const line of every) {
      expect(line.replace(/\[[^\]]*\]|\{\w+\}/g, ''), line).not.toMatch(/\b(she|he|hers?|his|him)\b/i);
      for (const v of VOICES) expect(speak(line, v), line).not.toMatch(/[[\]|]/);
    }
  });

  it('has 300 or more lines for women', () => {
    const banks = Object.values(BANKS).flatMap((b) => (b as Bank<never>).tiers.map((t) => t.women));
    const lists = [...banks, ...COMBOS.map((c) => c.women)];
    for (const l of lists) expect(l.length).toBeGreaterThanOrEqual(2);
    expect(new Set(lists.flat()).size).toBeGreaterThanOrEqual(300);
  });
});

describe('tidy', () => {
  it('fixes singulars and doubled periods', () => {
    expect(tidy('1 chats, 1 replies, 1.5 hours, 21 days')).toBe('1 chat, 1 reply, 1.5 hours, 21 days');
    expect(tidy('used 1 times')).toBe('used once');
    expect(tidy('at 6–9 p.m..')).toBe('at 6–9 p.m.');
  });
});
