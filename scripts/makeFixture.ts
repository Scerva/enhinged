/**
 * Generates a synthetic Hinge export with known answers. Nothing here is random: every row comes
 * from a small set of hand-designed match "archetypes" and fixed daily patterns, so the expected
 * value of each metric can be worked out by hand (see the table below and tests/metrics.test.ts).
 *
 * Run `npm run fixture` to write fixtures/out/fixture-a.zip (gitignored: *.zip).
 *
 * Fixture A, timezone America/New_York, data ends 2026-11-30 09:10 local.
 *
 *   type  opened  per prior/recent  msgs  sent  recv  latency  number@  notes
 *   N1    me      2 / 4             13    7     6     10 min   msg 12   opener > 80 chars, starts 9 p.m.
 *   N2    her     2 / 4             15    7     8     60 min   msg 14   number is in a multi-line quoted message
 *   R1    me      6 / 5             10    7     3     26 h     –        16–40 char opener, one revived double text
 *   R2    her     5 / 5             7     2     5     12 h     –        ends on her message
 *   D1    me      8 / 6             1     1     0     –        –        "hey" (stock opener), 8:30 a.m.
 *   D2    me      6 / 5             2     2     0     –        –        "Hi there" + unanswered double text, 1 p.m.
 *   E     me      1 / 0             6     6     0     –        –        possible deleted account, 5 double texts
 *   G     me      0 / 1             5     3     2     10 min   –        user SENDS a phone number: counts as given
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import { DAY, Localizer } from '../src/lib/time';

export const FIXTURE_TZ = 'America/New_York';
const L = new Localizer(FIXTURE_TZ);

/** Local wall time in the fixture zone → UTC ms. */
export function localToUtc(y: number, mo: number, d: number, h = 0, mi = 0, s = 0): number {
  const wall = Date.UTC(y, mo - 1, d, h, mi, s);
  let t = wall - L.offset(wall);
  t = wall - L.offset(t);
  return t;
}

const dayParts = (ms: number) => {
  const w = new Date(L.wall(ms));
  return [w.getUTCFullYear(), w.getUTCMonth() + 1, w.getUTCDate()] as const;
};

/** Rotate through timestamp spellings: with ms, without ms, microseconds, space-separated with no zone. */
let tsCounter = 0;
export function fmtTs(ms: number): string {
  const iso = new Date(ms).toISOString();
  switch (tsCounter++ % 4) {
    case 0:
      return iso; // 2025-03-01T12:05:00.000Z
    case 1:
      return iso.replace(/\.\d{3}Z$/, 'Z'); // no milliseconds
    case 2:
      return iso.replace(/\.(\d{3})Z$/, '.$1123Z'); // microseconds
    default:
      return iso.slice(0, 19).replace('T', ' '); // no zone: UTC
  }
}

function csv(headers: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  const q = (v: string | number | boolean | null | undefined) => {
    if (v === null || v === undefined) return '';
    const s = String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(','), ...rows.map((r) => r.map(q).join(','))].join('\n') + '\n';
}

type Arch = 'N1' | 'N2' | 'R1' | 'R2' | 'D1' | 'D2' | 'E' | 'G';
type Step = [day: number, hhmm: string, dir: 'sent' | 'received', text: string, quote?: boolean];

const SANDWICH = ['a hot dog', 'a taco', 'a burrito', 'a calzone', 'a quesadilla', 'a pop-tart', 'a wrap', 'cereal soup'];
const HEIST = ['the llama', 'the canoe', 'the trombone', 'the giant pretzel', 'the lighthouse', 'the vintage scooter', 'the parrot', 'the snow fort'];

/** Message scripts per archetype. `k` is the archetype's running index, used to vary text. */
function script(a: Arch, k: number, phoneSuffix: string): Step[] {
  switch (a) {
    case 'N1':
      return [
        [0, '21:00', 'sent', `I have to know the story behind the photo with ${HEIST[k % HEIST.length]}, because it looks like the opening scene of a heist movie`],
        [0, '21:10', 'received', 'Ha, it is a long story, involving a dare'],
        [0, '21:20', 'sent', 'I have time. Start with the dare'],
        [0, '21:30', 'received', 'Okay so my sister bet me twenty dollars'],
        [0, '21:40', 'sent', 'This is already worth it'],
        [1, '21:00', 'received', 'Sorry, fell asleep! Where was I'],
        [1, '21:10', 'sent', 'The twenty dollars'],
        [1, '21:20', 'received', 'Right. I won, obviously'],
        [1, '21:30', 'sent', 'Obviously. Want to celebrate with a drink this week?'],
        [1, '21:40', 'received', 'Yes, Thursday works'],
        [1, '21:50', 'sent', 'Thursday it is. Easier to plan over text?'],
        [1, '22:00', 'received', `Sure, it's 917 555 ${phoneSuffix}`],
        [1, '22:10', 'sent', 'Great, texting you now'],
      ];
    case 'N2':
      return [
        [0, '20:00', 'received', 'Your hiking photo, where is that?'],
        [0, '21:00', 'sent', 'Breakneck Ridge. Have you done it?'],
        [0, '21:10', 'received', 'Not yet, is it hard?'],
        [0, '22:10', 'sent', 'Hard enough to brag about after'],
        [0, '22:20', 'received', 'Perfect, I love bragging'],
        [0, '23:20', 'sent', 'A natural fit then'],
        [1, '20:00', 'received', 'Okay, serious question, mountains or beach?'],
        [1, '21:00', 'sent', 'Mountains, then beach to recover'],
        [1, '21:10', 'received', 'Correct answer'],
        [1, '22:10', 'sent', 'Do I get a prize'],
        [1, '22:20', 'received', 'Maybe'],
        [1, '23:20', 'sent', 'I will take maybe'],
        [2, '20:00', 'received', 'Okay I like you, "against my better judgment"', true],
        [2, '20:05', 'received', `Here's my number:\n(212) 555-${phoneSuffix}\n"text me", ok?`],
        [2, '21:05', 'sent', 'Done, check your phone'],
      ];
    case 'R1': {
      const opener = k < 3 ? 'Your dog looks like a tiny senator' : `Settle this: is ${SANDWICH[(k - 3) % SANDWICH.length]} a sandwich?`;
      return [
        [0, '19:00', 'sent', opener],
        [0, '21:00', 'received', 'Haha, maybe'],
        [2, '03:00', 'sent', 'Sorry, crazy week. How is yours going?'],
        [2, '03:05', 'sent', 'Also, I stand by it'],
        [2, '03:10', 'sent', 'Completely'],
        [2, '20:30', 'received', 'Busy too, all good'],
        [3, '22:30', 'sent', 'What are you up to this weekend?'],
        [4, '08:00', 'sent', 'Hope the week is going well'],
        [4, '21:00', 'received', 'Thanks, you too'],
        [5, '23:00', 'sent', 'We should get a drink sometime'],
      ];
    }
    case 'R2':
      return [
        [0, '20:00', 'received', 'Hi! Love your prompt about road trips'],
        [0, '20:05', 'received', 'Where was the best one?'],
        [1, '08:05', 'sent', 'Utah, no question. You?'],
        [1, '20:00', 'received', 'Big Sur'],
        [1, '20:10', 'received', 'Though, honestly, anything with snacks'],
        [2, '08:10', 'sent', 'Snacks are the whole point'],
        [2, '21:00', 'received', 'Agreed'],
      ];
    case 'D1':
      return [[0, '08:30', 'sent', ['hey', 'Hey', 'hey', 'hey '][k % 4]]];
    case 'D2':
      return [
        [0, '13:00', 'sent', k % 2 ? ' hi there ' : 'Hi there'],
        [0, '21:00', 'sent', 'How is your week going?'],
      ];
    case 'E':
      return [
        [0, '23:00', 'sent', 'Your cooking prompt is a bold claim'],
        [1, '07:00', 'sent', 'Good morning, still thinking about it'],
        [1, '20:00', 'sent', 'Anyway, how was your day?'],
        [3, '10:00', 'sent', 'Hello?'],
        [5, '10:00', 'sent', 'Guess not'],
        [8, '12:00', 'sent', 'Take care'],
      ];
    case 'G':
      return [
        [0, '19:30', 'sent', 'Okay, your second prompt made me laugh out loud on the train'],
        [0, '20:00', 'received', 'Haha, thank you, that was the goal'],
        [0, '20:10', 'sent', 'Call me sometime, 415-555-0123'],
        [0, '20:30', 'received', 'Maybe! Let us keep chatting here for now'],
        [0, '20:40', 'sent', 'Fair enough'],
      ];
  }
}

const PRIOR_MIX: [Arch, number][] = [['N1', 2], ['N2', 2], ['R1', 6], ['R2', 5], ['D1', 8], ['D2', 6], ['E', 1]];
const RECENT_MIX: [Arch, number][] = [['N1', 4], ['N2', 4], ['R1', 5], ['R2', 5], ['D1', 6], ['D2', 5], ['G', 1]];

/** Round-robin over archetype queues so types spread across the year. */
function interleave(mix: [Arch, number][]): Arch[] {
  const left = new Map(mix);
  const out: Arch[] = [];
  while (out.length < mix.reduce((s, [, n]) => s + n, 0)) {
    for (const [a] of mix) {
      const n = left.get(a)!;
      if (n > 0) {
        out.push(a);
        left.set(a, n - 1);
      }
    }
  }
  return out;
}

export type FixtureTruth = {
  tz: string;
  asOfUtc: number;
  recentStartUtc: number;
  priorStartUtc: number;
  matches: { id: string; arch: Arch; startLocal: string; period: 'prior' | 'recent' }[];
  likes: number;
  likesRecent: number;
  likesPrior: number;
  likeComments: number;
  skips: number;
  roses: number;
  roseComments: number;
  blocks: number;
  /** Earliest event in the export (the first like), for perWeek. */
  firstEventUtc: number;
};

export function makeFixtureFiles(): { files: Record<string, string>; truth: FixtureTruth } {
  tsCounter = 0;
  const files: Record<string, string> = {};
  const truth: FixtureTruth = {
    tz: FIXTURE_TZ,
    asOfUtc: localToUtc(2026, 11, 30, 9, 10),
    recentStartUtc: Date.UTC(2025, 10, 30, 14, 10),
    priorStartUtc: Date.UTC(2024, 10, 30, 14, 10),
    matches: [],
    likes: 0,
    likesRecent: 0,
    likesPrior: 0,
    likeComments: 0,
    skips: 0,
    roses: 0,
    roseComments: 0,
    blocks: 0,
    firstEventUtc: localToUtc(2024, 10, 1, 7, 0),
  };
  const inRecent = (t: number) => t > truth.recentStartUtc && t <= truth.asOfUtc;
  const inPrior = (t: number) => t > truth.priorStartUtc && t <= truth.recentStartUtc;

  // ---- Matches and messages -------------------------------------------------------------------
  const msgRows: (string | null)[][] = [];
  const voiceRows: string[][] = [];
  const counters = new Map<Arch, number>();
  let phone = 100;
  let id = 0;
  for (const [period, startDay, mix] of [
    ['prior', localToUtc(2024, 12, 5), PRIOR_MIX],
    ['recent', localToUtc(2025, 12, 5), RECENT_MIX],
  ] as const) {
    let cursor = startDay;
    for (const arch of interleave(mix as [Arch, number][])) {
      // Keep each chat clear of DST changes so elapsed hours equal wall-clock hours.
      while (L.offset(cursor) !== L.offset(cursor + 10 * DAY)) cursor += DAY;
      const k = counters.get(arch) ?? 0;
      counters.set(arch, k + 1);
      const matchId = `m${String(++id).padStart(3, '0')}${arch.toLowerCase()}`;
      const [y, mo, d] = dayParts(cursor + 12 * 3_600_000);
      const steps = script(arch, k, String(phone++).padStart(4, '0'));
      truth.matches.push({ id: matchId, arch, startLocal: `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`, period });
      for (const [dd, hhmm, dir, text, quote] of steps) {
        const [hh, mm] = hhmm.split(':').map(Number);
        const t = localToUtc(y, mo, d + dd, hh, mm);
        msgRows.push([matchId, fmtTs(t), dir, text, quote ? 'true' : 'false']);
      }
      if (arch === 'N2') voiceRows.push([fmtTs(localToUtc(y, mo, d + 1, 22, 0)), 'received', matchId]);
      cursor += 10 * DAY;
    }
  }
  // Shuffle-free but not sorted: write messages grouped oddly to prove the parser sorts them.
  msgRows.reverse();
  files['Hinge/Messages/chat_message.csv'] = csv(['match_id', 'timestamp', 'action', 'message', 'has_quote'], msgRows);
  files['Hinge/Messages/chat_message.txt'] = 'Plain-text copy; the app reads the CSV.\n';
  files['Hinge/Messages/Voice/chat_voice_note.csv'] = csv(['timestamp', 'action', 'match_id'], voiceRows);

  // ---- Likes and skips ------------------------------------------------------------------------
  // 2024-10-01 … 2025-02-28: 4 likes a day (under the cap).
  // 2025-03-01 … 2026-11-30: 8 likes a day, except every fifth day (k % 5 == 4) has 3.
  // Likes alternate between 7 and 8 a.m.; the same number of skips land at 9 a.m.
  const likeRows: (string | null)[][] = [];
  const skipRows: string[][] = [];
  for (let day = localToUtc(2024, 10, 1, 12), k0 = 0; ; day += DAY) {
    const [y, mo, d] = dayParts(day);
    if (Date.UTC(y, mo - 1, d) > Date.UTC(2026, 10, 30)) break;
    const capPhase = Date.UTC(y, mo - 1, d) >= Date.UTC(2025, 2, 1);
    const k = capPhase ? k0++ : -1;
    const n = !capPhase ? 4 : k % 5 === 4 ? 3 : 8;
    for (let j = 0; j < n; j++) {
      const t = localToUtc(y, mo, d, 7 + (j % 2), 5 * Math.floor(j / 2));
      const comment = j === 0 ? `Your ${['dog', 'bookshelf', 'hiking photo'][d % 3]} prompt, "great" choice` : null;
      likeRows.push([fmtTs(t), comment]);
      truth.likes++;
      if (comment) truth.likeComments++;
      if (inRecent(t)) truth.likesRecent++;
      if (inPrior(t)) truth.likesPrior++;
      skipRows.push([fmtTs(localToUtc(y, mo, d, 9, 5 * j))]);
      truth.skips++;
    }
  }
  files['Hinge/Matches/match_likes.csv'] = csv(['timestamp', 'comment'], likeRows);
  files['Hinge/Matches/match_likes.txt'] = 'Plain-text copy.\n';
  files['Hinge/Matches/Skips/match_skips.csv'] = csv(['timestamp'], skipRows);

  // ---- Roses: every Saturday noon from 2024-10-05; two in three carry a note -----------------
  const roseRows: (string | null)[][] = [];
  for (let t = localToUtc(2024, 10, 5, 12), k = 0; t <= localToUtc(2026, 11, 28, 12) + 3_600_000; k++) {
    const [y, mo, d] = dayParts(t);
    const at = localToUtc(y, mo, d, 12);
    const comment = k % 3 !== 2 ? 'This made me smile' : null;
    roseRows.push([fmtTs(at), comment]);
    truth.roses++;
    if (comment) truth.roseComments++;
    t = localToUtc(y, mo, d + 7, 12);
  }
  files['Hinge/Matches/match_roses.csv'] = csv(['timestamp', 'comment'], roseRows);

  // ---- Blocks: singles on the 15th of each month, plus three busy days ---------------------
  const blockRows: string[][] = [];
  for (let i = 0; i < 24; i++) {
    const y = 2024 + Math.floor((10 + i) / 12);
    const mo = ((10 + i) % 12) + 1;
    blockRows.push([fmtTs(localToUtc(y, mo, 15, 18))]);
  }
  const burst = (y: number, mo: number, d: number, n: number) => {
    for (let j = 0; j < n; j++) blockRows.push([fmtTs(localToUtc(y, mo, d, 22, j * 3))]);
  };
  burst(2025, 6, 14, 7);
  burst(2026, 2, 7, 5);
  burst(2026, 8, 1, 4); // four: not a sweep
  truth.blocks = blockRows.length;
  files['Hinge/Matches/match_blocks.csv'] = csv(['timestamp'], blockRows);

  // ---- User and settings history ----------------------------------------------------------
  // Sensitive columns are present so tests can prove they never reach the model.
  files['Hinge/User/user.csv'] = csv(
    ['first_name', 'phone_number', 'email', 'birthday', 'ethnicity', 'religion', 'politics', 'drugs', 'marijuana', 'timezone_id', 'signup_timestamp', 'dating_intention', 'hinge_location'],
    [['Sam', '+1 646 555 0147', 'sam.fixture@example.com', '1994-02-03', 'FIXTURE_ETHNICITY', 'FIXTURE_RELIGION', 'FIXTURE_POLITICS', 'FIXTURE_DRUGS', 'FIXTURE_MARIJUANA', FIXTURE_TZ, '2024-10-01T16:00:00.000Z', 'Visiting NYC until 3/15', 'Brooklyn']],
  );
  files['Hinge/User/user.txt'] = 'Plain-text copy.\n';
  files['Hinge/User/user_history.csv'] = csv(
    ['timestamp', 'metro_area', 'age_pref_min', 'age_pref_max', 'religion_pref'],
    [
      ['2024-10-01T16:00:00Z', 'New York', 25, 35, 'FIXTURE_RELIGION_PREF'],
      ['2025-01-10T16:00:00Z', '', 26, '', ''],
      ['2025-04-01T16:00:00Z', 'Chicago', '', '', ''],
      ['2025-04-08T16:00:00Z', 'New York', '', '', ''],
      ['2025-09-01T16:00:00Z', 'Austin', '', 36, ''],
      ['2025-09-05T16:00:00Z', 'New York', '', '', ''],
      ['2026-06-01T16:00:00Z', 'Chicago', '', '', ''],
      ['2026-06-04T16:00:00Z', 'New York', '', '', ''],
    ],
  );

  // ---- Profile --------------------------------------------------------------------------------
  const p = (y: number, mo: number, d: number, h: number, mi = 0) => fmtTs(localToUtc(y, mo, d, h, mi));
  files['Hinge/Profile/profile_prompt_answers.csv'] = csv(
    ['active', 'timestamp', 'prompt', 'answer'],
    [
      ['false', p(2024, 10, 1, 12), 'My simple pleasures', 'Sushi.'],
      ['false', p(2024, 10, 1, 12, 5), "I'm looking for", 'Someone to explore Brooklyn with'],
      ['false', p(2025, 2, 16, 21), 'Typical Sunday', 'Brunch in Brooklyn, or whatever'],
      ['false', p(2025, 2, 16, 21, 4), 'My simple pleasures', 'Sushi or whatever!'],
      ['false', p(2025, 2, 16, 21, 8), 'Together, we could', 'Long walks or whatever'],
      ['false', p(2025, 2, 16, 21, 12), 'I geek out on', 'A good book, or whatever'],
      ['true', p(2025, 8, 3, 10), 'My simple pleasures', 'sushi'],
      ['true', p(2026, 4, 20, 9), 'My most irrational fear', 'Bad puns lol'],
      ['true', p(2026, 5, 1, 12), 'Typical Sunday', 'Dinner in Brooklyn then a walk. I will definately beat you at Mario Kart'],
      ['false', p(2025, 5, 2, 12), 'Two truths and a lie', 'I lived in Lisbon, I can juggle, I love Lisbon in winter'],
    ],
  );
  files['Hinge/Profile/profile_prompt_polls.csv'] = csv(
    ['active', 'timestamp', 'prompt', 'options'],
    [
      ['false', p(2024, 10, 12, 20), "Let's debate", JSON.stringify(['Omasake at the counter', 'Pizza in the park', 'Tacos'])],
      ['false', p(2024, 10, 20, 20), "Let's debate", JSON.stringify(['Omasake, obviously', 'Dim sum', 'Ramen'])],
      ['true', p(2026, 3, 1, 9), 'Pick one', JSON.stringify(['Espresso', 'Matcha', 'Neither'])],
    ],
  );
  files['Hinge/Media/user_media.csv'] = csv(
    ['active', 'timestamp', 'prompt', 'caption'],
    Array.from({ length: 9 }, (_, i) => [i < 6 ? 'true' : 'false', p(2024 + (i > 4 ? 1 : 0), 1 + i, 3, 12), i % 2 ? 'Me in my element' : null, i === 0 ? 'At the lake' : null]),
  );
  files['Hinge/Prompts/conversation_starters.csv'] = csv(
    ['timestamp', 'tip'],
    [
      [p(2025, 6, 1, 12), JSON.stringify(['Ask about their trip to Lisbon', 'Compare favorite sushi spots', 'Recommend a Brooklyn bar'])],
      [p(2026, 6, 1, 12), JSON.stringify(['Ask about their trip to Lisbon', 'Swap dog photos'])],
    ],
  );

  // ---- Money ----------------------------------------------------------------------------------
  files['Hinge/Consent/records_of_consent_history.csv'] = csv(
    ['timestamp', 'type'],
    [
      ...Array.from({ length: 40 }, (_, i) => [p(2025, 1 + (i % 12), 1 + (i % 27), 12), 'Paywall Action']),
      ...Array.from({ length: 5 }, (_, i) => [p(2024, 10, 1 + i, 12), 'Terms Accepted']),
    ],
  );
  files['Hinge/Purchases/store_apple_purchases.csv'] = csv(['usd_price', 'product_name'], [['11.99', 'Hinge+ 1 Week']]);
  files['Hinge/Purchases/store_google_purchases.csv'] = 'usd_price,product_name\n,\n';

  // ---- App requests ------------------------------------------------------------------------
  // 2025-11-01 … 2026-11-29: a 7:00–7:30 session (a request a minute) and a 9:00–9:20 p.m. session
  // (every two minutes). 2026-11-30: morning only. The URL column has quoted commas.
  const http: string[] = ['timestamp,method,url,status'];
  const req = (t: number) => http.push(`${fmtTs(t)},GET,"/v1/feed?fields=a,b&q=""x""",200`);
  req(localToUtc(2024, 11, 3, 10));
  req(localToUtc(2024, 11, 3, 10, 1));
  for (let day = localToUtc(2025, 11, 1, 12); ; day += DAY) {
    const [y, mo, d] = dayParts(day);
    if (Date.UTC(y, mo - 1, d) > Date.UTC(2026, 10, 30)) break;
    for (let mi = 0; mi <= 30; mi++) req(localToUtc(y, mo, d, 7, mi));
    if (Date.UTC(y, mo - 1, d) < Date.UTC(2026, 10, 30)) for (let mi = 0; mi <= 20; mi += 2) req(localToUtc(y, mo, d, 21, mi));
  }
  files['Hinge/App/app_http_requests.csv'] = http.join('\r\n') + '\r\n';

  // ---- Files that must be ignored --------------------------------------------------------------
  files['Hinge/Safety/harm_reports.csv'] = 'timestamp,report\n2025-01-01T00:00:00Z,FIXTURE_HARM_REPORT\n';
  files['Hinge/Selfie/selfie_verification.csv'] = 'timestamp,result\n2025-01-01T00:00:00Z,FIXTURE_SELFIE\n';
  files['__MACOSX/Hinge/Matches/._match_likes.csv'] = 'junk';

  return { files, truth };
}

export async function zipFiles(files: Record<string, string>): Promise<Uint8Array> {
  const zip = new JSZip();
  for (const [path, body] of Object.entries(files)) zip.file(path, body);
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

export async function makeFixtureZip(): Promise<{ zip: Uint8Array; truth: FixtureTruth }> {
  const { files, truth } = makeFixtureFiles();
  return { zip: await zipFiles(files), truth };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { zip, truth } = await makeFixtureZip();
  const out = resolve(dirname(fileURLToPath(import.meta.url)), '../fixtures/out/fixture-a.zip');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, zip);
  console.log(`Wrote ${out} (${(zip.length / 1024).toFixed(0)} KB, ${truth.matches.length} matches, ${truth.likes} likes)`);
}
