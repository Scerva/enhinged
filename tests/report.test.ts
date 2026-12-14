import { describe, expect, it } from 'vitest';
import { analyze } from '../src/app/analyze';
import { makeFixtureZip } from '../scripts/makeFixture';
import { stages } from '../src/report/Funnel';
import { int, oneIn, pct, pts, signedPct } from '../src/report/format';
import type { FunnelResult } from '../src/metrics/funnel';

describe('format', () => {
  it('renders nulls as a dash', () => {
    expect(pct(null)).toBe('–');
    expect(int(undefined)).toBe('–');
    expect(oneIn(0)).toBe('–');
  });
  it('formats rates and changes', () => {
    expect(pct(0.1234, 1)).toBe('12.3%');
    expect(int(12345)).toBe('12,345');
    expect(oneIn(0.08)).toBe('1 in 13');
    expect(oneIn(0.25)).toBe('1 in 4');
    expect(signedPct(0.5)).toBe('+50%');
    expect(signedPct(-0.184)).toBe('−18%');
    expect(signedPct(Infinity)).toBe('new');
    expect(pts(0.2, 0.15)).toBe('+5.0 pts');
  });
});

describe('funnel stages', () => {
  const base: FunnelResult = {
    n: 20, likes: 100, skips: 300, seen: 400, likeRate: 0.25, matches: 20, matchesPer100Likes: 20,
    replied: 16, replyRate: 0.8, numbers: 4, numberRate: 0.2, likesPerNumber: 25, numberRateOfReplied: 0.25,
  };
  it('includes profiles seen when there are skips', () => {
    expect(stages(base).map((s) => s.label)).toEqual(['Profiles seen', 'Likes sent', 'Matches', 'Got a reply', 'Got a number']);
    expect(stages(base)[2].step).toBeCloseTo(0.2);
  });
  it('drops profiles seen when the export has no skips', () => {
    const s = stages({ ...base, skips: 0, seen: 100, likeRate: 1 });
    expect(s[0].label).toBe('Likes sent');
    expect(s[0].step).toBeNull();
  });
});

describe('analyze', () => {
  it('returns the three report metrics for fixture A, with no raw model attached', async () => {
    const { zip } = await makeFixtureZip();
    const rep = await analyze(new Blob([zip as Uint8Array<ArrayBuffer>]));
    expect(rep.tz).toBe('America/New_York');
    expect(rep.results.funnel).not.toBeNull();
    expect(rep.results.openers).not.toBeNull();
    expect(rep.results.periodTable).not.toBeNull();
    expect(Object.keys(rep).sort()).toEqual(['asOf', 'firstEvent', 'firstName', 'results', 'tz']);
  });
});
