import { describe, expect, it } from 'vitest';
import { PERSONAS, personaFiles } from '../scripts/personas';
import { zipFiles } from '../scripts/makeFixture';
import { runMetrics } from '../src/metrics';
import { buildModel } from '../src/model/buildModel';
import { loadExport } from '../src/parse/loadExport';
import { cardPeriod, cardStats, compact, headlines } from '../src/share/cardData';
import { isIOS } from '../src/share/device';
import { balance, wrap } from '../src/share/drawCard';

describe('share card', () => {
  it('knows iPhones and iPads, including iPads that report as a Mac', () => {
    const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15';
    expect(isIOS({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)', maxTouchPoints: 5 })).toBe(true);
    expect(isIOS({ userAgent: mac, maxTouchPoints: 5 })).toBe(true);
    expect(isIOS({ userAgent: mac, maxTouchPoints: 0 })).toBe(false);
    expect(isIOS({ userAgent: 'Mozilla/5.0 (Linux; Android 16; Pixel 10)', maxTouchPoints: 5 })).toBe(false);
  });
  it('shortens only counts too long for the row', () => {
    expect(compact(9999)).toBe('9,999');
    expect(compact(12345)).toBe('12.3K');
  });
  it('shows one month once and a span as two', () => {
    const d = (s: string) => new Date(`${s}T12:00:00Z`);
    expect(cardPeriod(d('2026-01-02'), d('2026-01-20'), 'UTC')).toBe('Jan 2026');
    expect(cardPeriod(d('2024-03-02'), d('2026-01-20'), 'UTC')).toBe('Mar 2024 – Jan 2026');
  });
  it('wraps without losing or splitting words', () => {
    const text = 'one two three four';
    const lines = wrap((s) => s.length, text, 9);
    expect(lines).toEqual(['one two', 'three', 'four']);
    expect(wrap((s) => s.length, 'extraordinarily', 5)).toEqual(['extraordinarily']);
  });
  it('evens out lines without adding one', () => {
    const measure = (s: string) => s.length;
    expect(wrap(measure, 'you start chats that do not start', 28)).toEqual(['you start chats that do not', 'start']);
    expect(balance(measure, 'you start chats that do not start', 28)).toEqual(['you start chats', 'that do not start']);
  });
  it('never carries a name, message, prompt text or city, for any persona', async () => {
    for (const p of PERSONAS) {
      const m = buildModel(await loadExport(await zipFiles(personaFiles(p))));
      const r = runMetrics(m);
      const secrets = [
        m.user.firstName,
        r.stockOpener?.text,
        r.staleIntention?.text,
        r.travel?.home,
        ...(r.travel?.cities ?? []),
        ...(r.openers?.stock.map((s) => s.text) ?? []),
      ].filter((s): s is string => !!s && s.length > 3);
      for (const women of [true, false]) {
        const card = JSON.stringify([headlines(r, m.asOf, { women, match: 'they' }), cardStats(r)]).toLowerCase();
        for (const s of secrets) expect(card, `${p.slug}: ${s}`).not.toContain(s.toLowerCase());
      }
    }
  }, 60_000);
});
