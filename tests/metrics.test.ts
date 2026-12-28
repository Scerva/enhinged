/**
 * Every metric on fixture A. Literal expectations are worked out by hand from the archetype table
 * in scripts/makeFixture.ts; bulk counts (likes, roses) come from the generator's `truth`.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { DAY, HOUR } from '../src/lib/time';
import { buildModel } from '../src/model/buildModel';
import { loadFixtureA, type Loaded } from './setup';

let L: Loaded;
beforeAll(async () => {
  L = await loadFixtureA();
});

const close = (a: number | null | undefined, b: number) => expect(a).toBeCloseTo(b, 6);
const archOf = (id: string) => L.truth.matches.find((m) => m.id === id)!.arch;
const matchesOf = (arch: string) => L.model.matches.filter((m) => archOf(m.id) === arch);

describe('parsing and model', () => {
  it('reports byte progress up to the total', () => {
    const last = L.progress[L.progress.length - 1];
    expect(last[0]).toBe(last[1]);
    expect(last[1]).toBeGreaterThan(500_000);
    for (let k = 1; k < L.progress.length; k++) expect(L.progress[k][0]).toBeGreaterThanOrEqual(L.progress[k - 1][0]);
  });

  it('uses the export timezone and ends at the last activity', () => {
    expect(L.model.tz).toBe('America/New_York');
    expect(L.model.asOf.getTime()).toBe(L.truth.asOfUtc);
    expect(L.model.firstEvent.getTime()).toBe(L.truth.firstEventUtc);
  });

  it('builds 60 matches with sorted messages and 1-based indexes', () => {
    expect(L.model.matches).toHaveLength(60);
    for (const m of L.model.matches) {
      m.msgs.forEach((msg, k) => {
        expect(msg.i).toBe(k + 1);
        if (k) expect(msg.t.getTime()).toBeGreaterThanOrEqual(m.msgs[k - 1].t.getTime());
      });
      expect(m.nSent + m.nRecv).toBe(m.msgs.length);
    }
    const starts = L.model.matches.map((m) => m.start.getTime());
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
  });

  it('finds her number in a quoted multi-line message', () => {
    for (const m of matchesOf('N2')) expect(m.number?.i).toBe(14);
    for (const m of matchesOf('N1')) expect(m.number?.i).toBe(12);
  });

  it('counts a number the user gave out, and says who shared it', () => {
    const [g] = matchesOf('G');
    expect(g.nRecv).toBe(2);
    expect(g.number).toMatchObject({ i: 3, gave: true, got: false });
    for (const m of matchesOf('N1')) expect(m.number).toMatchObject({ gave: false, got: true });
  });

  it('counts a chat where both sides shared a number once, and skips numbers sent to someone who never wrote', () => {
    const row = (match_id: string, action: string, min: number, message: string) => ({ match_id, action, message, timestamp: `2026-01-01 10:0${min}:00` });
    const m = buildModel({
      files: {
        chat_message: [
          row('both', 'received', 1, 'text me, 212 555 0101'),
          row('both', 'sent', 2, 'just did, mine is 415-555-0123'),
          row('silent', 'sent', 1, 'text me, 415-555-0123'),
        ],
      },
      purchases: null,
      http: null,
    });
    const by = new Map(m.matches.map((x) => [x.id, x]));
    expect(by.get('both')!.number).toMatchObject({ i: 1, gave: true, got: true });
    expect(by.get('silent')!.number).toBeUndefined();
    expect(JSON.stringify(m)).not.toMatch(/555/);
  });

  it('keeps the 0-received, 6-sent chat', () => {
    const [e] = matchesOf('E');
    expect([e.nSent, e.nRecv]).toEqual([6, 0]);
  });

  it('records openers only for chats the user started', () => {
    for (const m of L.model.matches) {
      if (m.openedBy === 'sent') expect(m.opener).toBe(m.msgs[0].text);
      else expect(m.opener).toBeUndefined();
    }
  });

  it('computes per-match latency at turn switches', () => {
    for (const m of matchesOf('N1')) close(m.myLatencyMedianH, 1 / 6);
    for (const m of matchesOf('N2')) close(m.myLatencyMedianH, 1);
    for (const m of matchesOf('R1')) {
      expect(m.latenciesH.map((h) => Math.round(h))).toEqual([30, 26, 26]);
      close(m.myLatencyMedianH, 26);
    }
    for (const m of matchesOf('D1')) expect(m.myLatencyMedianH).toBeUndefined();
  });

  it('forward-fills blank metro snapshots', () => {
    expect(L.model.metroHistory.map((s) => s.metro)).toEqual(['New York', 'New York', 'Chicago', 'New York', 'Austin', 'New York', 'Chicago', 'New York']);
  });

  it('reads an empty purchase file as no purchases', () => {
    expect(L.model.purchases).toEqual([{ usd: 11.99, product: 'Hinge+ 1 Week' }]);
  });

  it('streams the HTTP log down to sorted timestamps', () => {
    const h = L.model.http!;
    expect(h.length).toBe(2 + 395 * 31 + 394 * 11);
    for (let k = 1; k < h.length; k++) expect(h[k]).toBeGreaterThanOrEqual(h[k - 1]);
  });
});

describe('privacy', () => {
  const json = () => JSON.stringify(L.model, (_k, v) => (v instanceof Float64Array ? undefined : v));

  it('never loads sensitive user fields or ignored files', () => {
    const s = json();
    for (const bad of ['646 555 0147', 'sam.fixture@example.com', '1994-02-03', 'FIXTURE_']) expect(s).not.toContain(bad);
  });

  it('never keeps received message text or her numbers', () => {
    const s = json();
    for (const bad of ['Ha, it is a long story', 'Haha, maybe', "Here's my number", '555-0', '917 555', 'against my better judgment']) {
      expect(s).not.toContain(bad);
    }
    for (const m of L.model.matches) for (const msg of m.msgs) if (msg.dir === 'received' || msg.i > 1) expect(msg.text).toBe('');
  });
});

describe('funnel and per match', () => {
  it('funnel', () => {
    const f = L.r.funnel!;
    expect(f).toMatchObject({ n: 60, likes: 5084, skips: 5084, seen: 10168, matches: 60, replied: 34, numbers: 13, gave: 1, got: 12 });
    close(f.likeRate, 0.5);
    close(f.replyRate, 34 / 60);
    close(f.numberRate, 13 / 60);
    close(f.likesPerNumber, 5084 / 13);
    close(f.numberRateOfReplied, 13 / 34);
    close(f.matchesPer100Likes, (60 / 5084) * 100);
  });

  it('matchShape', () => {
    const s = L.r.matchShape!;
    close(s.herFirstShare, 16 / 60);
    close(s.deadShare, 26 / 60);
    expect(s.medianMsgs).toBe(7);
    close(s.share10plus, 23 / 60);
    close(s.sameDayShare, 26 / 60);
    close(s.weekPlusShare, 1 / 60);
    close(s.sentPerMatch, 226 / 60);
    close(s.recvPerMatch, 169 / 60);
  });

  it('matchesPerMonth', () => {
    expect(L.r.matchesPerMonth).toMatchObject({ recentCount: 30, priorCount: 30, recent: 2.5, prior: 2.5 });
  });

  it('periodTable', () => {
    const t = L.r.periodTable!;
    expect(t.earlier).toMatchObject({ matches: 30, replied: 15, herFirst: 7, tenPlus: 10, numbers: 4 });
    expect(t.latest).toMatchObject({ matches: 30, replied: 19, herFirst: 9, tenPlus: 13, numbers: 9 });
    expect(t.all).toMatchObject({ matches: 60, replied: 34, herFirst: 16, tenPlus: 23, numbers: 13, medianMsgs: 7 });
    close(t.latest.numberRate, 9 / 30);
  });

  it('byPeriod', () => {
    const b = L.r.byPeriod!;
    const want = new Map<string, { matches: number; numbers: number }>();
    for (const m of L.truth.matches) {
      const [y, mo] = m.startLocal.split('-').map(Number);
      const k = `Q${Math.floor((mo - 1) / 3) + 1} ${y}`;
      const w = want.get(k) ?? { matches: 0, numbers: 0 };
      w.matches++;
      if (m.arch === 'N1' || m.arch === 'N2' || m.arch === 'G') w.numbers++;
      want.set(k, w);
    }
    expect(b.quarters.map((q) => q.label)).toEqual(['Q4 2024', 'Q1 2025', 'Q2 2025', 'Q3 2025', 'Q4 2025', 'Q1 2026', 'Q2 2026', 'Q3 2026', 'Q4 2026']);
    for (const q of b.quarters) {
      expect({ matches: q.matches, numbers: q.numbers }).toEqual(want.get(q.label) ?? { matches: 0, numbers: 0 });
    }
    expect(b.quarters.map((q) => q.partial)).toEqual([false, false, false, false, false, false, false, false, true]);
    expect(b.partialEnd).toBe('2026-11-30');
    expect(b.years.map((y) => [y.year, y.matches])).toEqual([
      [2024, want.get('Q4 2024')!.matches],
      [2025, 60 - want.get('Q4 2024')!.matches - b.years[2].matches],
      [2026, b.years[2].matches],
    ]);
    expect(b.years.reduce((s, y) => s + y.numbers, 0)).toBe(13);
    expect(b.years[2].partial).toBe(true);
  });
});

describe('behavior', () => {
  it('replySpeed', () => {
    const r = L.r.replySpeed!;
    expect(r.n).toBe(34);
    close(r.medianH, 1);
    expect(r.buckets.map((b) => [b.n, b.hits])).toEqual([[7, 7], [6, 6], [0, 0], [10, 0], [11, 0]]);
    close(r.fastPct, 1);
    close(r.slowPct, 0);
  });

  it('balance', () => {
    const b = L.r.balance!;
    expect(b.n).toBe(34);
    close(b.ratio, 7 / 6);
    expect(b.buckets.map((x) => [x.n, x.hits])).toEqual([[10, 0], [12, 12], [1, 1], [11, 0]]);
    close(b.evenPct, 1);
    close(b.heavyPct, 0);
    expect([b.heavyCount, b.heavyNumbers]).toEqual([11, 0]);
  });

  it('lastWord', () => {
    expect(L.r.lastWord).toMatchObject({ count: 50, total: 60 });
    close(L.r.lastWord!.share, 50 / 60);
  });

  it('doubleText', () => {
    const d = L.r.doubleText!;
    expect([d.count, d.revived]).toEqual([27, 11]);
    close(d.reviveRate, 11 / 27);
    close(d.matchShare, 23 / 60);
  });

  it('openers', () => {
    const o = L.r.openers!;
    expect([o.n, o.replied]).toEqual([44, 18]);
    close(o.replyRate, 18 / 44);
    expect(o.buckets.map((b) => [b.n, b.hits])).toEqual([[25, 0], [12, 11], [1, 1], [6, 6]]) // 16–40 includes the deleted-account opener;
    close(o.shortRate, 0);
    close(o.longRate, 1);
    expect(o.medianLen).toBe(8);
    expect(o.stock.map((s) => [s.text, s.uses, s.replies])).toEqual([
      ['hey', 14, 0],
      ['Hi there', 11, 0],
      ['Your dog looks like a tiny senator', 3, 3],
    ]);
    expect(o.worstStock?.text).toBe('hey');
  });

  it('stockOpener and coldOpen', () => {
    expect(L.r.stockOpener).toMatchObject({ text: 'hey', uses: 14, replies: 0, rate: 0 });
    expect(L.r.coldOpen).toMatchObject({ n: 44, replied: 18 });
    close(L.r.coldOpen!.pct, 18 / 44);
  });

  it('whoOpens', () => {
    const w = L.r.whoOpens!;
    expect([w.herCount, w.myCount]).toEqual([16, 44]);
    close(w.herShare, 16 / 60);
    close(w.herConv, 6 / 16);
    close(w.myConv, 7 / 44);
    close(w.ratio, 6 / 16 / (7 / 44));
  });

  it('timing', () => {
    const t = L.r.timing!;
    expect([t.swipeCount, t.herCount]).toEqual([10168, 169]);
    close(t.swipeShare[9], 0.5);
    close(t.swipeShare[7] + t.swipeShare[8], 0.5);
    expect([t.herShare[20], t.herShare[21], t.herShare[22]].map((x) => Math.round(x * 169))).toEqual([77, 74, 18]);
    close(t.overlap, 0);
    expect([t.swipeWindow, t.herWindow]).toEqual(['7–10 a.m.', '8–11 p.m.']);
    close(t.swipePeak, 1);
    close(t.herPeak, 1);
    expect(t.parts.map((p) => [p.key, p.n, p.hits])).toEqual([
      ['morning', 14, 0],
      ['afternoon', 11, 0],
      ['evening', 18, 18],
      ['late', 1, 0],
    ]);
    expect(t.best?.label).toBe('from 6 to 10 p.m.');
    expect(t.worst?.label).toBe('before noon');
  });

  it('numberMoment', () => {
    const n = L.r.numberMoment!;
    expect(n.i).toBe(12);
    close(n.hours, 25);
    expect(n.reached).toBe(12);
    close(n.pct, 1);
  });

  it('trend', () => {
    const t = L.r.trend!;
    expect(t).toMatchObject({ recentMatches: 30, priorMatches: 30, recentNumbers: 9, priorNumbers: 4 });
    close(t.rel, 1.25);
    expect([t.recentLikes, t.priorLikes]).toEqual([L.truth.likesRecent, L.truth.likesPrior]);
    close(t.recentLPN, L.truth.likesRecent / 9);
    close(t.priorLPN, L.truth.likesPrior / 4);
  });
});

describe('operations', () => {
  it('dailyCap', () => {
    expect(L.r.dailyCap).toMatchObject({ n: 640, firstDay: '2025-03-01', cappedDays: 512, cap: 7 });
    close(L.r.dailyCap!.pct, 0.8);
  });

  it('attendance', () => {
    const a = L.r.attendance!;
    expect(a).toMatchObject({ days: 366, sessions: 730, numbers: 9, matches: 30 });
    close(a.hours, 18250 / 60);
    close(a.perDay, 730 / 366);
    close(a.hpn, 18250 / 60 / 9);
    close(a.minutesPerMatch, 18250 / 30);
  });

  it('spend', () => {
    expect(L.r.spend).toMatchObject({ spend: 11.99, purchases: 1, paywall: 40 });
  });

  it('roses and likeComments', () => {
    const r = L.r.roses!;
    expect([r.n, r.commented]).toEqual([L.truth.roses, L.truth.roseComments]);
    close(r.perWeek, L.truth.roses / ((L.truth.asOfUtc - L.truth.firstEventUtc) / (7 * DAY)));
    close(L.r.likeComments!.share, L.truth.likeComments / L.truth.likes);
  });

  it('sweeps', () => {
    expect(L.r.sweeps).toEqual({
      n: 40,
      days: [{ date: '2025-06-14', count: 7 }, { date: '2026-02-07', count: 5 }],
      top: [{ date: '2025-06-14', count: 7 }, { date: '2026-02-07', count: 5 }],
    });
  });

  it('travel', () => {
    expect(L.r.travel).toEqual({ n: 2, home: 'New York', cities: ['Chicago', 'Austin'] });
  });

  it('archive', () => {
    expect(L.r.archive).toEqual({
      n: 19,
      prompts: 10,
      media: 9,
      recurringAnswers: [{ text: 'Sushi.', count: 3 }],
      recurringNames: [{ text: 'Brooklyn', count: 3 }],
    });
  });

  it('starters', () => {
    expect(L.r.starters).toEqual({ n: 4, tips: 5, topics: ['trip to Lisbon', 'favorite sushi spots', 'Brooklyn bar', 'dog photos'] });
  });

  it('staleIntention and staleProfile', () => {
    expect(L.r.staleIntention).toEqual({ n: 1, text: 'Visiting NYC until 3/15' });
    expect(L.r.staleProfile).toMatchObject({ days: 213, last: '2026-05-01' });
  });

  it('diction', () => {
    const d = L.r.diction!;
    expect(d.hits.map((h) => [h.term, h.kind, h.count, h.sources, h.months, h.sessions])).toEqual([
      ['omasake', 'misspelling', 2, ['polls'], ['2024-10'], 2],
      ['definately', 'misspelling', 1, ['answers'], ['2026-05'], 1],
      ['or whatever', 'filler', 4, ['answers'], ['2025-02'], 1],
      ['lol', 'filler', 1, ['answers'], ['2026-04'], 1],
    ]);
    expect(d.hits[0].fix).toBe('omakase');
  });

  it('deletedAccounts', () => {
    expect(L.r.deletedAccounts).toEqual({ n: 60, count: 1 });
  });
});

describe('small-sample rule', () => {
  it('returns null under 15, never a placeholder', async () => {
    const { buildModel } = await import('../src/model/buildModel');
    const { runMetrics } = await import('../src/metrics');
    const tiny = buildModel(
      {
        files: {
          chat_message: Array.from({ length: 14 }, (_, k) => ({ match_id: `m${k}`, action: 'sent', message: 'hey', timestamp: new Date(Date.UTC(2025, 0, 1 + k)).toISOString(), has_quote: 'false' })),
          match_likes: [],
          match_skips: [],
        },
        purchases: null,
        http: null,
      },
      'UTC',
    );
    const r = runMetrics(tiny);
    for (const id of ['funnel', 'matchShape', 'replySpeed', 'balance', 'lastWord', 'doubleText', 'openers', 'whoOpens', 'timing', 'trend', 'numberMoment', 'attendance', 'spend', 'roses', 'dailyCap'] as const) {
      expect(r[id], id).toBeNull();
    }
    expect(r.deletedAccounts).toEqual({ n: 14, count: 0 });
  });
});

it('is deterministic', async () => {
  const { makeFixtureZip } = await import('../scripts/makeFixture');
  const { loadExport } = await import('../src/parse/loadExport');
  const { buildModel } = await import('../src/model/buildModel');
  const { runMetrics } = await import('../src/metrics');
  const again = runMetrics(buildModel(await loadExport((await makeFixtureZip()).zip), 'UTC'));
  expect(JSON.stringify(again)).toBe(JSON.stringify(L.r));
  expect(HOUR).toBe(3_600_000);
});
