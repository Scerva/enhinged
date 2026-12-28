/**
 * Ten synthetic Hinge exports with different habits, for previewing the report. Unlike
 * makeFixture.ts (hand-built, exact answers), these are random but seeded: each persona's export
 * is the same on every run.
 *
 * `npx tsx scripts/personas.ts` writes fixtures/out/persona-<slug>.zip.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DAY, HOUR, Localizer } from '../src/lib/time';
import type { Gender, Orientation } from '../src/taglines/voice';
import { zipFiles } from './makeFixture';

// ---- Seeded randomness ------------------------------------------------------------------------

export type Rng = () => number;
export function rngFor(seed: string): Rng {
  let a = 0;
  for (let i = 0; i < seed.length; i++) a = (Math.imul(a ^ seed.charCodeAt(i), 2654435761) + i) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const chance = (r: Rng, p: number) => r() < p;
const pick = <T>(r: Rng, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
function poisson(r: Rng, mean: number): number {
  if (mean <= 0) return 0;
  if (mean > 30) return Math.max(0, Math.round(mean + Math.sqrt(mean) * normal(r)));
  const L = Math.exp(-mean);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= r();
  } while (p > L);
  return k - 1;
}
function normal(r: Rng): number {
  return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
}
/** Lognormal around a median (hours), sigma in log space. */
const lognormal = (r: Rng, median: number, sigma: number) => median * Math.exp(sigma * normal(r));
function weighted<T>(r: Rng, items: [T, number][]): T {
  const tot = items.reduce((s, [, w]) => s + w, 0);
  let x = r() * tot;
  for (const [v, w] of items) if ((x -= w) <= 0) return v;
  return items[items.length - 1][0];
}

// ---- Persona definition -----------------------------------------------------------------------

export type Persona = {
  slug: string;
  name: string;
  /** Shown above each preview report; not part of the export. */
  sketch: string;
  tz: string;
  home: string;
  /** Months of history before the export date. */
  months: number;
  /** Activity multiplier by months-before-asOf ranges; anything not covered is 1. */
  activity?: { from: number; to: number; x: number }[];
  likesPerDay: number;
  /** Share of days the user opens the app at all. */
  activeDays: number;
  /** Free users stop at 8 likes a day. */
  paid: boolean;
  skipsPerLike: number;
  likeComment: number;
  /** Matches per 100 likes. */
  mp100: number;
  herOpens: number;
  /** Chance she answers the user's opener, by opener length class. */
  replyByLen: { short: number; mid: number; long: number; xl: number };
  openerMix: { short: number; mid: number; long: number; xl: number };
  stock?: { text: string; share: number; reply: number };
  /** Opener reply multiplier by local day part. */
  dayPart?: Partial<Record<'morning' | 'afternoon' | 'evening' | 'late', number>>;
  /** Who the report is written for. Straight men unless set. */
  gender?: Gender;
  orientation?: Orientation;
  /** Chance an engaged chat ends in a number. */
  convert: number;
  /** Share of those where the user gives theirs instead of being given one. */
  gives?: number;
  herOpenBoost: number;
  /** Multiplier on `convert` for matches in the latest 12 months. */
  recentConvert: number;
  myLatencyH: number;
  herLatencyH: number;
  /** Extra messages per turn (geometric mean) for the user and for her. */
  myBurst: number;
  herBurst: number;
  /** Turns in a chat that fizzles. */
  fizzleTurns: number;
  /** Turns before the number. */
  numberTurns: number;
  /** Chance the user, not she, lets a fizzling chat die. */
  iGhost: number;
  doubleText: number;
  revive: number;
  monologue: number;
  swipeHours: [number, number][];
  herHours: [number, number][];
  rosesPerWeek: number;
  roseComment: number;
  purchases: number[];
  paywall: number;
  sessionsPerDay: number;
  sessionMin: number;
  unmatchShare: number;
  sweeps: { daysAgo: number; count: number }[];
  intention: string;
  travel: { daysAgo: number; city: string; days: number }[];
  prompts: { daysAgo: number; prompt: string; answer: string; active: boolean }[];
  polls?: { daysAgo: number; prompt: string; options: string[]; active: boolean }[];
  media: number;
  starters: string[][];
};

const AS_OF = { y: 2026, m: 12, d: 10, h: 22 };

// ---- Text pools -------------------------------------------------------------------------------

const OPENERS = {
  short: ['hey', 'Hey!', 'hi there', 'hey :)', 'Hello', 'heyy', 'Hi!', 'whats up'],
  mid: [
    'Your dog looks like a senator',
    'Okay, best taco in town?',
    'Is a hot dog a sandwich?',
    'That hiking photo is unreal',
    'I need the story on photo 3',
    'Coffee or matcha, no wrong answers',
    'Your Sunday sounds perfect',
    'Bold claim about the pizza',
    'What are you reading right now?',
    'Tell me about the sailboat',
  ],
  long: [
    'Your answer about Sunday mornings is exactly right. Pancakes or waffles?',
    'I have to ask about the karaoke photo. What song was it?',
    'Okay your travel prompt has me curious, where was the best meal?',
    'Two truths and a lie: I think the lie is the skydiving one. Close?',
    'The bookstore photo is great. What is the last book you loved?',
    'You said you make the best lasagna. I am going to need proof.',
    'Your dog in the second photo looks like he runs the household.',
  ],
  xl: [
    'I have a very strong opinion about your pizza ranking and I think we need to settle it over an actual slice, but first: why is the crust so low on your list?',
    'Your prompt about getting lost in a new city is the most relatable thing I have read today. The last time I did that I ended up at a wedding. What happened on yours?',
    'Okay, the photo with the canoe looks like the opening scene of a movie where everything goes wrong in a funny way. Please tell me how that day actually went.',
    'You said your simple pleasure is a long walk with a coffee, which is correct, but I need to know your order because it says a lot about a person.',
  ],
};
const MINE = ['Ha, that is great', 'Okay, tell me more', 'No way', 'That sounds fun', 'What are you up to this weekend?', 'Same, honestly', 'Where was that?', 'I love that', 'Fair point', 'Okay, I am convinced', 'We should get a drink sometime', 'How was your week?'];
const HERS = ['haha yes', 'Totally', 'It was a long day', 'Not much, you?', 'That is funny', 'Maybe!', 'I love that place', 'Ok fair', 'You first', 'Sounds good'];
const lenClass = ['short', 'mid', 'long', 'xl'] as const;
type LenClass = (typeof lenClass)[number];

function csv(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const q = (v: string | number | null | undefined) => {
    if (v === null || v === undefined) return '';
    const s = String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(','), ...rows.map((r) => r.map(q).join(','))].join('\n') + '\n';
}

// ---- Generator --------------------------------------------------------------------------------

export function personaFiles(p: Persona): Record<string, string> {
  const r = rngFor(p.slug);
  const L = new Localizer(p.tz);
  const local = (y: number, mo: number, d: number, h = 0, mi = 0) => {
    const wall = Date.UTC(y, mo - 1, d, h, mi);
    let t = wall - L.offset(wall);
    t = wall - L.offset(t);
    return t;
  };
  const asOf = local(AS_OF.y, AS_OF.m, AS_OF.d, AS_OF.h);
  const start = asOf - p.months * 30.44 * DAY;
  const recentStart = asOf - 365 * DAY;
  const monthsBefore = (t: number) => (asOf - t) / (30.44 * DAY);
  const activity = (t: number) => {
    const mb = monthsBefore(t);
    for (const a of p.activity ?? []) if (mb >= a.from && mb < a.to) return a.x;
    return 1;
  };
  const hourOf = (t: number) => L.hour(t);
  /** Midnight local of the day holding t, plus h hours and a random minute. */
  const atHour = (t: number, h: number) => {
    const w = new Date(L.wall(t));
    return local(w.getUTCFullYear(), w.getUTCMonth() + 1, w.getUTCDate(), 0, 0) + h * HOUR + Math.floor(r() * 60) * 60_000;
  };
  /** Next time at or after t whose local hour is drawn from `hours`. */
  const snap = (t: number, hours: [number, number][]) => {
    const h = weighted(r, hours);
    let c = atHour(t, h);
    if (c < t) c = atHour(t + DAY, h);
    return c;
  };
  const ts = (ms: number) => new Date(ms).toISOString();

  // Likes and skips, day by day.
  const likeRows: (string | null)[][] = [];
  const skipRows: string[][] = [];
  const likeTimes: number[] = [];
  for (let day = start; day < asOf; day += DAY) {
    const act = activity(day);
    if (act <= 0 || !chance(r, Math.min(1, p.activeDays * Math.min(act, 1.5)))) continue;
    let n = poisson(r, p.likesPerDay * act);
    if (!p.paid) n = Math.min(n, 8);
    const h0 = weighted(r, p.swipeHours);
    for (let j = 0; j < n; j++) {
      const t = atHour(day, h0) + j * 90_000 + Math.floor(r() * 60_000);
      if (t >= asOf) continue;
      likeRows.push([ts(t), chance(r, p.likeComment) ? pick(r, ['Your dog!', 'Love this answer', 'Okay this made me laugh', 'Big fan of this photo', 'Strong take']) : null]);
      likeTimes.push(t);
    }
    const s = poisson(r, n * p.skipsPerLike);
    for (let j = 0; j < s; j++) {
      const t = atHour(day, h0) + j * 40_000;
      if (t < asOf) skipRows.push([ts(t)]);
    }
  }

  // Matches.
  const msgRows: string[][] = [];
  const blocks: number[] = [];
  let id = 0;
  let phone = 1000;
  const deadMatches: number[] = [];
  for (const lt of likeTimes) {
    if (!chance(r, p.mp100 / 100)) continue;
    const mStart = lt + lognormal(r, 10, 1) * HOUR;
    if (mStart >= asOf - 6 * HOUR) continue;
    const matchId = `p${String(++id).padStart(4, '0')}`;
    const msgs: [number, 'sent' | 'received', string][] = [];
    const add = (t: number, dir: 'sent' | 'received', text: string) => {
      if (t < asOf) msgs.push([t, dir, text]);
    };
    const recent = mStart > recentStart;
    const herFirst = chance(r, p.herOpens);
    let t = mStart;
    let engaged: boolean;
    if (herFirst) {
      t = snap(t + lognormal(r, 3, 0.8) * HOUR, p.herHours);
      add(t, 'received', pick(r, HERS));
      engaged = true;
    } else {
      t = snap(t + lognormal(r, 2, 1) * HOUR, p.swipeHours);
      const useStock = p.stock && chance(r, p.stock.share);
      let text: string;
      let pr: number;
      if (useStock) {
        text = p.stock!.text;
        pr = p.stock!.reply;
      } else {
        const c = weighted<LenClass>(r, lenClass.map((k) => [k, p.openerMix[k]]));
        text = pick(r, OPENERS[c]);
        pr = p.replyByLen[c];
      }
      const h = hourOf(t);
      const part = h >= 6 && h < 12 ? 'morning' : h >= 12 && h < 18 ? 'afternoon' : h >= 18 && h < 22 ? 'evening' : 'late';
      pr *= p.dayPart?.[part] ?? 1;
      add(t, 'sent', text);
      engaged = chance(r, Math.min(0.97, pr));
      if (!engaged) {
        if (chance(r, p.monologue)) {
          for (let k = 0; k < 4 + Math.floor(r() * 3); k++) add((t += lognormal(r, 30, 0.5) * HOUR), 'sent', pick(r, ['Hello?', 'Still around?', 'Hope your week is going well', 'Guess not', 'Take care']));
        } else if (chance(r, p.doubleText)) {
          add((t += lognormal(r, 20, 0.5) * HOUR), 'sent', 'Still thinking about that, by the way');
          if (chance(r, p.revive)) {
            add((t = snap(t + lognormal(r, 4, 0.8) * HOUR, p.herHours)), 'received', 'Sorry, busy week!');
            engaged = true;
          }
        }
      } else {
        add((t = snap(t + lognormal(r, p.herLatencyH, 1) * HOUR, p.herHours)), 'received', pick(r, HERS));
      }
    }

    if (engaged) {
      const conv = Math.min(0.95, p.convert * (herFirst ? p.herOpenBoost : 1) * (recent ? p.recentConvert : 1));
      const gotNumber = chance(r, conv);
      const turns = gotNumber
        ? Math.max(2, Math.round(lognormal(r, p.numberTurns, 0.4)))
        : Math.max(1, Math.round(lognormal(r, p.fizzleTurns, 0.6)));
      const iEnd = !gotNumber && chance(r, p.iGhost);
      for (let k = 0; k < turns; k++) {
        // The user's turn.
        if (iEnd && k === turns - 1) break;
        const myLag = lognormal(r, p.myLatencyH, 1.1) * HOUR;
        t += myLag;
        if (myLag > 4 * HOUR && chance(r, 0.6)) t = snap(t, p.swipeHours);
        add(t, 'sent', pick(r, MINE));
        for (let b = 0; b < poisson(r, p.myBurst); b++) add((t += (1 + r() * 4) * 60_000), 'sent', pick(r, MINE));
        // Her turn, or silence.
        if (!gotNumber && !iEnd && k === turns - 1) {
          if (chance(r, p.doubleText)) {
            add((t += lognormal(r, 20, 0.5) * HOUR), 'sent', 'Anyway, hope the week is good');
            if (chance(r, p.revive)) add((t = snap(t + lognormal(r, 5, 0.8) * HOUR, p.herHours)), 'received', 'Ha, sorry, it has been a week');
          }
          break;
        }
        const herLag = lognormal(r, p.herLatencyH, 1) * HOUR;
        t += herLag;
        if (herLag > 2 * HOUR && chance(r, 0.6)) t = snap(t, p.herHours);
        if (gotNumber && k === turns - 1) {
          const num = `${pick(r, ['917', '646', '312', '415', '206', '512'])} 555 ${String(phone++).slice(-4)}`;
          if (p.gives && chance(r, p.gives)) {
            add(t, 'received', 'Want to move this to text?');
            add(t + 5 * 60_000, 'sent', `Sure, I'm at ${num}`);
            break;
          }
          add(t, 'received', `Easier over text, ${num}`);
          if (chance(r, 0.4)) add(t + 8 * 60_000, 'sent', 'Great, texting you now');
          break;
        }
        add(t, 'received', pick(r, HERS));
        for (let b = 0; b < poisson(r, p.herBurst); b++) add((t += (1 + r() * 4) * 60_000), 'received', pick(r, HERS));
      }
    }
    if (!msgs.length) continue;
    for (const [mt, dir, text] of msgs) msgRows.push([matchId, ts(mt), dir, text, 'false']);
    const last = msgs[msgs.length - 1][0];
    if (!msgs.some((m) => m[1] === 'received')) deadMatches.push(last);
    else if (chance(r, p.unmatchShare * 0.3)) blocks.push(last + lognormal(r, 72, 1) * HOUR);
  }
  for (const t of deadMatches) if (chance(r, p.unmatchShare)) blocks.push(t + lognormal(r, 96, 1) * HOUR);
  for (const s of p.sweeps) {
    const base = atHour(asOf - s.daysAgo * DAY, 23);
    for (let j = 0; j < s.count; j++) blocks.push(base + j * 40_000);
  }

  const files: Record<string, string> = {};
  files['Hinge/Messages/chat_message.csv'] = csv(['match_id', 'timestamp', 'action', 'message', 'has_quote'], msgRows);
  files['Hinge/Messages/Voice/chat_voice_note.csv'] = 'timestamp,action,match_id\n';
  files['Hinge/Matches/match_likes.csv'] = csv(['timestamp', 'comment'], likeRows);
  files['Hinge/Matches/Skips/match_skips.csv'] = csv(['timestamp'], skipRows);
  files['Hinge/Matches/match_blocks.csv'] = csv(['timestamp'], blocks.filter((t) => t < asOf).sort((a, b) => a - b).map((t) => [ts(t)]));

  const roseRows: (string | null)[][] = [];
  for (let w = start; w < asOf; w += 7 * DAY) {
    if (activity(w) <= 0) continue;
    for (let k = 0; k < poisson(r, p.rosesPerWeek * Math.min(1, activity(w))); k++) {
      const t = atHour(w + Math.floor(r() * 7) * DAY, weighted(r, p.swipeHours));
      if (t < asOf) roseRows.push([ts(t), chance(r, p.roseComment) ? 'Had to send this one' : null]);
    }
  }
  files['Hinge/Matches/match_roses.csv'] = csv(['timestamp', 'comment'], roseRows);

  const daysAgo = (d: number) => ts(atHour(asOf - d * DAY, 20));
  files['Hinge/User/user.csv'] = csv(
    ['first_name', 'timezone_id', 'signup_timestamp', 'dating_intention', 'hinge_location'],
    [[p.name, p.tz, ts(start - 2 * DAY), p.intention, p.home]],
  );
  const hist: string[][] = [[ts(start - 2 * DAY), p.home]];
  for (const tr of [...p.travel].sort((a, b) => b.daysAgo - a.daysAgo)) {
    hist.push([daysAgo(tr.daysAgo), tr.city]);
    hist.push([daysAgo(tr.daysAgo - tr.days), p.home]);
  }
  files['Hinge/User/user_history.csv'] = csv(['timestamp', 'metro_area'], hist);
  files['Hinge/Profile/profile_prompt_answers.csv'] = csv(
    ['active', 'timestamp', 'prompt', 'answer'],
    p.prompts.map((q) => [String(q.active), daysAgo(q.daysAgo), q.prompt, q.answer]),
  );
  files['Hinge/Profile/profile_prompt_polls.csv'] = csv(
    ['active', 'timestamp', 'prompt', 'options'],
    (p.polls ?? []).map((q) => [String(q.active), daysAgo(q.daysAgo), q.prompt, JSON.stringify(q.options)]),
  );
  files['Hinge/Media/user_media.csv'] = csv(
    ['active', 'timestamp', 'prompt', 'caption'],
    Array.from({ length: p.media }, (_, i) => [String(i < 6), daysAgo(30 + i * 40), null, null]),
  );
  files['Hinge/Prompts/conversation_starters.csv'] = csv(
    ['timestamp', 'tip'],
    p.starters.map((tips, i) => [daysAgo(200 - i * 60), JSON.stringify(tips)]),
  );
  files['Hinge/Consent/records_of_consent_history.csv'] = csv(
    ['timestamp', 'type'],
    Array.from({ length: p.paywall }, () => [ts(start + r() * (asOf - start)), 'Paywall Action']),
  );
  files['Hinge/Purchases/store_apple_purchases.csv'] = csv(['usd_price', 'product_name'], p.purchases.map((u) => [u.toFixed(2), 'Hinge+']));

  // App requests, latest 12 months only, to keep the file small.
  const http: string[] = ['timestamp,method,url,status'];
  for (let day = Math.max(start, recentStart); day < asOf; day += DAY) {
    const act = activity(day);
    if (act <= 0 || !chance(r, Math.min(1, p.activeDays * Math.min(act, 1.5)))) continue;
    for (let s = 0; s < Math.max(1, poisson(r, p.sessionsPerDay * Math.min(act, 1.5))); s++) {
      let t = atHour(day, weighted(r, p.swipeHours));
      const end = t + lognormal(r, p.sessionMin, 0.6) * 60_000;
      for (; t < end && t < asOf; t += 20_000 + r() * 40_000) http.push(`${ts(t)},GET,/v1/feed,200`);
    }
  }
  files['Hinge/App/app_http_requests.csv'] = http.join('\n') + '\n';
  return files;
}

// ---- The ten personas -------------------------------------------------------------------------

const EVENING: [number, number][] = [[19, 3], [20, 4], [21, 4], [22, 2]];
const BASE = {
  activeDays: 0.75,
  paid: false,
  skipsPerLike: 2.5,
  likeComment: 0.1,
  mp100: 8,
  herOpens: 0.2,
  replyByLen: { short: 0.38, mid: 0.45, long: 0.5, xl: 0.5 },
  openerMix: { short: 0.25, mid: 0.4, long: 0.25, xl: 0.1 },
  convert: 0.25,
  herOpenBoost: 1.3,
  recentConvert: 1,
  myLatencyH: 2,
  herLatencyH: 3,
  myBurst: 0.3,
  herBurst: 0.3,
  fizzleTurns: 3,
  numberTurns: 7,
  iGhost: 0.3,
  doubleText: 0.15,
  revive: 0.3,
  monologue: 0.01,
  swipeHours: EVENING,
  herHours: EVENING,
  rosesPerWeek: 0.5,
  roseComment: 0.5,
  purchases: [] as number[],
  paywall: 10,
  sessionsPerDay: 2,
  sessionMin: 8,
  unmatchShare: 0.2,
  sweeps: [] as { daysAgo: number; count: number }[],
  travel: [] as Persona['travel'],
  polls: [] as NonNullable<Persona['polls']>,
  media: 6,
  starters: [] as string[][],
} satisfies Partial<Persona>;

export const PERSONAS: Persona[] = [
  {
    ...BASE,
    slug: 'marcus',
    name: 'Marcus',
    sketch: 'NYC, 31. Maxes out likes every day on Hinge+, opens with “hey”, replies in minutes.',
    tz: 'America/New_York',
    home: 'New York',
    months: 30,
    likesPerDay: 14,
    activeDays: 0.95,
    paid: true,
    likeComment: 0.02,
    mp100: 3,
    herOpens: 0.08,
    stock: { text: 'hey', share: 0.55, reply: 0.12 },
    openerMix: { short: 0.6, mid: 0.3, long: 0.08, xl: 0.02 },
    replyByLen: { short: 0.18, mid: 0.3, long: 0.5, xl: 0.55 },
    convert: 0.16,
    recentConvert: 0.7,
    myLatencyH: 0.1,
    fizzleTurns: 2,
    swipeHours: [[7, 2], [8, 2], [12, 2], [22, 3], [23, 3]],
    purchases: [29.99, 29.99, 29.99, 49.99, 49.99, 29.99, 49.99, 29.99],
    paywall: 6,
    sessionsPerDay: 6,
    sessionMin: 12,
    unmatchShare: 0.3,
    sweeps: [{ daysAgo: 300, count: 22 }, { daysAgo: 120, count: 9 }],
    intention: 'Figuring out my dating goals',
    prompts: [
      { daysAgo: 700, prompt: 'My simple pleasures', answer: 'Gym, then pizza', active: false },
      { daysAgo: 520, prompt: 'My simple pleasures', answer: 'gym then pizza', active: true },
      { daysAgo: 520, prompt: 'Typical Sunday', answer: 'Football and wings', active: true },
      { daysAgo: 520, prompt: 'I go crazy for', answer: 'A good steak lol', active: true },
      { daysAgo: 300, prompt: 'Two truths', answer: 'Gym, then pizza, then nap', active: false },
    ],
    starters: [['Ask about their gym routine', 'Recommend a pizza place']],
  },
  {
    ...BASE,
    slug: 'dev',
    name: 'Dev',
    sketch: 'San Francisco, 27. Likes a few profiles a day, comments on nearly all, writes long openers.',
    tz: 'America/Los_Angeles',
    home: 'San Francisco',
    months: 26,
    likesPerDay: 3,
    likeComment: 0.85,
    mp100: 22,
    herOpens: 0.3,
    openerMix: { short: 0.03, mid: 0.2, long: 0.45, xl: 0.32 },
    replyByLen: { short: 0.3, mid: 0.55, long: 0.75, xl: 0.8 },
    convert: 0.38,
    recentConvert: 1.25,
    myLatencyH: 1.2,
    numberTurns: 6,
    iGhost: 0.15,
    rosesPerWeek: 0.6,
    roseComment: 0.95,
    paywall: 24,
    sessionsPerDay: 1.5,
    sessionMin: 6,
    unmatchShare: 0.1,
    intention: 'Long-term relationship',
    prompts: [
      { daysAgo: 600, prompt: 'I geek out on', answer: 'Sourdough hydration ratios', active: false },
      { daysAgo: 60, prompt: 'I geek out on', answer: 'Sourdough, bouldering at Mission Cliffs and bad sci-fi', active: true },
      { daysAgo: 60, prompt: 'Together, we could', answer: 'Find the best burrito in the Mission (it is La Taqueria, fight me)', active: true },
      { daysAgo: 45, prompt: 'The way to win me over', answer: 'Send me your most controversial food opinion', active: true },
    ],
    starters: [
      ['Ask about their sourdough starter', 'Compare favorite burrito spots', 'Ask about bouldering'],
      ['Share a controversial food opinion', 'Recommend a sci-fi book', 'Ask about Mission Cliffs'],
    ],
  },
  {
    ...BASE,
    slug: 'theo',
    name: 'Theo',
    sketch: 'Chicago, 34. Replies a day later, lets her lead, and was doing better two years ago.',
    tz: 'America/Chicago',
    home: 'Chicago',
    months: 32,
    likesPerDay: 6,
    mp100: 9,
    herOpens: 0.45,
    herOpenBoost: 2.2,
    convert: 0.22,
    recentConvert: 0.55,
    myLatencyH: 20,
    herLatencyH: 2,
    herBurst: 0.6,
    fizzleTurns: 4,
    numberTurns: 9,
    iGhost: 0.65,
    swipeHours: [[6, 3], [7, 3], [12, 1]],
    herHours: EVENING,
    purchases: [19.99],
    paywall: 14,
    unmatchShare: 0.15,
    intention: 'Long-term relationship, open to short',
    prompts: [
      { daysAgo: 650, prompt: 'Typical Sunday', answer: 'Farmers market, then a long run by the lake', active: true },
      { daysAgo: 650, prompt: 'I am weirdly attracted to', answer: 'People who definately know their way around a crossword', active: true },
      { daysAgo: 640, prompt: 'Green flags I look for', answer: 'Opinions about deep dish', active: true },
    ],
    starters: [['Ask about the lakefront run', 'Compare crossword times']],
  },
  {
    ...BASE,
    slug: 'jamal',
    name: 'Jamal',
    sketch: 'Atlanta, 29. Took most of last year off, rewrote his profile, and came back sharper.',
    tz: 'America/New_York',
    home: 'Atlanta',
    months: 34,
    activity: [{ from: 12, to: 20, x: 0.05 }, { from: 0, to: 9, x: 1.3 }],
    likesPerDay: 7,
    mp100: 10,
    likeComment: 0.35,
    convert: 0.16,
    recentConvert: 2.2,
    openerMix: { short: 0.1, mid: 0.35, long: 0.4, xl: 0.15 },
    myLatencyH: 1.5,
    numberTurns: 6,
    rosesPerWeek: 0.4,
    paywall: 30,
    intention: 'Long-term relationship',
    prompts: [
      { daysAgo: 900, prompt: 'About me', answer: 'Just a chill guy or whatever', active: false },
      { daysAgo: 900, prompt: 'Typical Sunday', answer: 'Church, food, or whatever', active: false },
      { daysAgo: 880, prompt: 'I go crazy for', answer: 'Wings or whatever', active: false },
      { daysAgo: 70, prompt: 'Typical Sunday', answer: 'Brunch at Home Grown, then the BeltLine on a bike', active: true },
      { daysAgo: 70, prompt: 'I will pick the restaurant if', answer: 'You promise to order dessert', active: true },
      { daysAgo: 65, prompt: 'Dating me is like', answer: 'A Braves game: long, fun, snacks involved', active: true },
    ],
    starters: [['Ask about the BeltLine', 'Recommend a brunch spot', 'Talk about the Braves']],
  },
  {
    ...BASE,
    slug: 'ben',
    name: 'Ben',
    sketch: 'Denver, 38. Writes paragraphs, double texts, and keeps going after she stops.',
    tz: 'America/Denver',
    home: 'Denver',
    months: 28,
    likesPerDay: 5,
    mp100: 11,
    herOpens: 0.15,
    openerMix: { short: 0.05, mid: 0.2, long: 0.35, xl: 0.4 },
    replyByLen: { short: 0.3, mid: 0.4, long: 0.4, xl: 0.33 },
    convert: 0.11,
    myLatencyH: 0.6,
    herLatencyH: 8,
    myBurst: 1.6,
    herBurst: 0.1,
    fizzleTurns: 4,
    numberTurns: 12,
    iGhost: 0.05,
    doubleText: 0.65,
    revive: 0.1,
    monologue: 0.12,
    rosesPerWeek: 1.4,
    roseComment: 0.1,
    purchases: [34.99, 34.99],
    unmatchShare: 0.05,
    intention: 'Life partner',
    prompts: [
      { daysAgo: 500, prompt: 'My simple pleasures', answer: 'Hiking Mount Bierstadt at sunrise', active: false },
      { daysAgo: 480, prompt: 'My simple pleasures', answer: 'Hiking Bierstadt at sunrise', active: true },
      { daysAgo: 480, prompt: 'Dating me is like', answer: 'Hiking Bierstadt at sunrise: early, worth it', active: true },
      { daysAgo: 480, prompt: 'I value', answer: 'Honesty, loyalty and seperate bank accounts', active: true },
    ],
    starters: [['Ask about Mount Bierstadt']],
  },
  {
    ...BASE,
    slug: 'luisa',
    name: 'Luisa',
    gender: 'woman',
    orientation: 'gay',
    gives: 0.5,
    sketch: 'Los Angeles, 25. Swipes between midnight and 3 a.m., sends roses, never edits her profile.',
    tz: 'America/Los_Angeles',
    home: 'Los Angeles',
    months: 27,
    likesPerDay: 9,
    activeDays: 0.85,
    mp100: 6,
    herOpens: 0.25,
    swipeHours: [[0, 3], [1, 4], [2, 3], [23, 2]],
    herHours: [[12, 2], [18, 3], [19, 4], [20, 3]],
    dayPart: { late: 0.6, evening: 1.4, afternoon: 1.2 },
    convert: 0.2,
    myLatencyH: 9,
    rosesPerWeek: 2.2,
    roseComment: 0.05,
    likeComment: 0.03,
    paywall: 48,
    unmatchShare: 0.25,
    sweeps: [{ daysAgo: 410, count: 11 }],
    intention: 'Short-term fun',
    prompts: [
      { daysAgo: 610, prompt: 'My most irrational fear', answer: 'Running out of tacos lol', active: true },
      { daysAgo: 610, prompt: 'Two truths and a lie', answer: 'I can surf, I can cook, I have never been to a restaraunt alone lol', active: true },
      { daysAgo: 605, prompt: 'Typical Sunday', answer: 'Venice, tacos, sleep lol', active: true },
    ],
    polls: [{ daysAgo: 600, prompt: 'Pick one', options: ['Tacos', 'Expresso', 'Ramen lol'], active: true }],
    starters: [['Ask about surfing', 'Recommend a taco truck']],
  },
  {
    ...BASE,
    slug: 'owen',
    name: 'Owen',
    sketch: 'Boston, 33. Light user, free tier, even chats, and asks for the number the same day.',
    tz: 'America/New_York',
    home: 'Boston',
    months: 25,
    likesPerDay: 3.5,
    activeDays: 0.6,
    mp100: 14,
    herOpens: 0.35,
    herOpenBoost: 1,
    convert: 0.42,
    myLatencyH: 0.4,
    herLatencyH: 0.5,
    numberTurns: 4,
    fizzleTurns: 2,
    myBurst: 0.2,
    herBurst: 0.25,
    likeComment: 0.5,
    rosesPerWeek: 0.25,
    paywall: 3,
    sessionsPerDay: 1,
    sessionMin: 5,
    intention: 'Long-term relationship',
    prompts: [
      { daysAgo: 120, prompt: 'Together, we could', answer: 'Get a lobster roll in Gloucester and argue about the Celtics', active: true },
      { daysAgo: 115, prompt: 'I want someone who', answer: 'Makes plans, not pen pals', active: true },
    ],
    starters: [['Ask about Gloucester', 'Talk about the Celtics']],
  },
  {
    ...BASE,
    slug: 'raj',
    name: 'Raj',
    sketch: 'Seattle, 30. Consultant who swipes in every city he flies to. His intention still mentions a trip.',
    tz: 'America/Los_Angeles',
    home: 'Seattle',
    months: 29,
    likesPerDay: 6,
    mp100: 9,
    convert: 0.18,
    recentConvert: 1.1,
    likeComment: 0.25,
    myLatencyH: 4,
    purchases: [19.99, 19.99, 19.99],
    intention: 'Visiting Austin until 4/2, then back in Seattle',
    travel: [
      { daysAgo: 700, city: 'San Francisco', days: 5 },
      { daysAgo: 560, city: 'New York', days: 9 },
      { daysAgo: 430, city: 'Chicago', days: 4 },
      { daysAgo: 300, city: 'Austin', days: 30 },
      { daysAgo: 150, city: 'Denver', days: 6 },
      { daysAgo: 40, city: 'Boston', days: 5 },
    ],
    prompts: [
      { daysAgo: 400, prompt: 'I geek out on', answer: 'Airport lounges and Lisbon', active: false },
      { daysAgo: 330, prompt: 'Best travel story', answer: 'Missed a flight in Lisbon and found the best pastel de nata', active: true },
      { daysAgo: 330, prompt: 'My simple pleasures', answer: 'A window seat on the way to Lisbon', active: true },
      { daysAgo: 320, prompt: 'Typical Sunday', answer: 'Pike Place, then planning a trip to Lisbon', active: true },
    ],
    starters: [
      ['Ask about their trip to Lisbon', 'Compare favorite airports', 'Recommend a Seattle coffee shop'],
      ['Swap travel stories', 'Ask about Pike Place', 'Suggest a weekend trip'],
    ],
  },
  {
    ...BASE,
    slug: 'sam',
    name: 'Sam',
    gender: 'woman',
    gives: 0.7,
    sketch: 'Austin, 36. Joined eight months ago, so there is no year-over-year comparison yet.',
    tz: 'America/Chicago',
    home: 'Austin',
    months: 8,
    likesPerDay: 5,
    mp100: 9,
    convert: 0.3,
    herOpens: 0.3,
    myLatencyH: 3,
    rosesPerWeek: 0.2,
    paywall: 5,
    intention: 'Long-term relationship',
    prompts: [
      { daysAgo: 230, prompt: 'Typical Sunday', answer: 'Barton Springs then brisket', active: true },
      { daysAgo: 230, prompt: 'I will fall for you if', answer: 'You know a better taco than Veracruz', active: true },
    ],
    starters: [['Ask about Barton Springs']],
  },
  {
    ...BASE,
    slug: 'nate',
    name: 'Nate',
    sketch: 'Philadelphia, 28. Lots of matches, rarely answers them, and purges his list in bulk.',
    tz: 'America/New_York',
    home: 'Philadelphia',
    months: 31,
    likesPerDay: 8,
    activeDays: 0.9,
    mp100: 12,
    herOpens: 0.4,
    convert: 0.1,
    herOpenBoost: 1.2,
    recentConvert: 0.9,
    myLatencyH: 30,
    iGhost: 0.9,
    fizzleTurns: 2,
    doubleText: 0.02,
    swipeHours: [[13, 2], [14, 2], [21, 2]],
    rosesPerWeek: 0,
    likeComment: 0.08,
    paywall: 22,
    sessionsPerDay: 4,
    sessionMin: 14,
    unmatchShare: 0.5,
    sweeps: [{ daysAgo: 500, count: 18 }, { daysAgo: 330, count: 26 }, { daysAgo: 190, count: 14 }, { daysAgo: 25, count: 31 }],
    intention: 'Figuring it out',
    prompts: [
      { daysAgo: 800, prompt: 'My simple pleasures', answer: 'Cheesesteaks idk', active: true },
      { daysAgo: 800, prompt: 'Typical Sunday', answer: 'Eagles game tbh', active: true },
      { daysAgo: 795, prompt: 'I am looking for', answer: 'Someone fun idk', active: true },
    ],
    starters: [['Ask about the Eagles']],
  },
];

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const outDir = resolve(dirname(fileURLToPath(import.meta.url)), '../fixtures/out');
  mkdirSync(outDir, { recursive: true });
  for (const p of PERSONAS) {
    const zip = await zipFiles(personaFiles(p));
    writeFileSync(resolve(outDir, `persona-${p.slug}.zip`), zip);
    console.log(`persona-${p.slug}.zip ${(zip.length / 1024).toFixed(0)} KB`);
  }
}
