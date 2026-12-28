import { describe, expect, it } from 'vitest';
import { stages } from '../src/report/Funnel';
import { int, pct } from '../src/report/format';
import type { FunnelResult } from '../src/metrics/funnel';

describe('format', () => {
  it('renders nulls as a dash', () => {
    expect(pct(null)).toBe('–');
    expect(int(undefined)).toBe('–');
  });
  it('formats rates and changes', () => {
    expect(pct(0.1234, 1)).toBe('12.3%');
    expect(int(12345)).toBe('12,345');
  });
});

describe('funnel stages', () => {
  const base: FunnelResult = {
    n: 20, likes: 100, skips: 300, seen: 400, likeRate: 0.25, matches: 20, matchesPer100Likes: 20,
    replied: 16, replyRate: 0.8, numbers: 4, gave: 1, got: 3, numberRate: 0.2, likesPerNumber: 25, numberRateOfReplied: 0.25,
  };
  it('includes profiles seen when there are skips', () => {
    expect(stages(base).map((s) => s.label)).toEqual(['Profiles seen', 'Likes sent', 'Matches', 'Got a reply', 'Ended in a number', 'You gave yours', 'They gave theirs']);
    expect(stages(base)[2].step).toBeCloseTo(0.2);
    expect(stages(base)[5].step).toBeCloseTo(0.25);
  });
  it('drops profiles seen when the export has no skips', () => {
    const s = stages({ ...base, skips: 0, seen: 100, likeRate: 1 });
    expect(s[0].label).toBe('Likes sent');
    expect(s[0].step).toBeNull();
  });
});
