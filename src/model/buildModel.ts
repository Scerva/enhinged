import { PHONE_RE } from '../config';
import { median } from '../lib/stats';
import { HOUR, parseDate, resolveTimeZone } from '../lib/time';
import { parseBool, parseJsonArray, parseUsd, type Row } from '../parse/csv';
import type { RawExport } from '../parse/loadExport';
import type { Dir, Match, Model, Msg, Stamped } from './types';

const PHONE_RE_G = new RegExp(PHONE_RE.source, 'g');
export const redactPhones = (s: string) => s.replace(PHONE_RE_G, '[number]');

const rowsOf = (raw: RawExport, id: keyof RawExport['files']): Row[] => raw.files[id] ?? [];

function stamps(rows: Row[]): Date[] {
  const out: Date[] = [];
  for (const r of rows) {
    const d = parseDate(r.timestamp);
    if (d) out.push(d);
  }
  return out.sort((a, b) => a.getTime() - b.getTime());
}

function stampedWithComment(rows: Row[]): Stamped[] {
  const out: Stamped[] = [];
  for (const r of rows) {
    const t = parseDate(r.timestamp);
    if (t) out.push({ t, comment: r.comment?.trim() ? r.comment : null });
  }
  return out.sort((a, b) => a.t.getTime() - b.t.getTime());
}

function buildMatches(rows: Row[]): Match[] {
  type Pending = { t: Date; dir: Dir; text: string; order: number };
  const byId = new Map<string, Pending[]>();
  rows.forEach((r, order) => {
    const id = r.match_id;
    const t = parseDate(r.timestamp);
    const action = r.action?.trim().toLowerCase();
    if (!id || !t || (action !== 'sent' && action !== 'received')) return;
    let list = byId.get(id);
    if (!list) byId.set(id, (list = []));
    list.push({ t, dir: action, text: r.message ?? '', order });
  });

  const matches: Match[] = [];
  for (const [id, list] of byId) {
    list.sort((a, b) => a.t.getTime() - b.t.getTime() || a.order - b.order);
    const msgs: Msg[] = [];
    let gave: Msg | undefined;
    let got: Msg | undefined;
    const latenciesH: number[] = [];
    let nSent = 0;
    let nRecv = 0;
    list.forEach((p, k) => {
      const i = k + 1;
      if (p.dir === 'received') {
        nRecv++;
        const msg: Msg = { t: p.t, dir: p.dir, text: '', i };
        msgs.push(msg);
        if (!got && PHONE_RE.test(p.text)) got = msg;
      } else {
        nSent++;
        // Only the opener is ever shown, so only its text is kept, with phone-like strings redacted.
        const msg: Msg = { t: p.t, dir: p.dir, text: k === 0 ? redactPhones(p.text) : '', i };
        msgs.push(msg);
        if (!gave && PHONE_RE.test(p.text)) gave = msg;
        const prev = list[k - 1];
        if (prev && prev.dir === 'received') latenciesH.push((p.t.getTime() - prev.t.getTime()) / HOUR);
      }
    });
    // A number sent to someone who never wrote back isn't an exchange.
    if (!nRecv) gave = undefined;
    const first = gave && got ? (gave.i < got.i ? gave : got) : (gave ?? got);
    const openedBy = msgs[0].dir;
    matches.push({
      id,
      msgs,
      start: msgs[0].t,
      end: msgs[msgs.length - 1].t,
      nSent,
      nRecv,
      openedBy,
      opener: openedBy === 'sent' ? msgs[0].text : undefined,
      number: first && { t: first.t, i: first.i, gave: !!gave, got: !!got },
      latenciesH,
      myLatencyMedianH: median(latenciesH) ?? undefined,
    });
  }
  return matches.sort((a, b) => a.start.getTime() - b.start.getTime() || (a.id < b.id ? -1 : 1));
}

function forwardFillMetro(rows: Row[]): Model['metroHistory'] {
  const snaps = rows
    .map((r) => ({ t: parseDate(r.timestamp), metro: r.metro_area?.trim() || null }))
    .filter((s): s is { t: Date; metro: string | null } => s.t !== null)
    .sort((a, b) => a.t.getTime() - b.t.getTime());
  let last: string | null = null;
  return snaps.map((s) => {
    // Blank means unchanged, not empty.
    if (s.metro) last = s.metro;
    return { t: s.t, metro: last };
  });
}

export function buildModel(raw: RawExport, fallbackTz?: string): Model {
  const userRow = rowsOf(raw, 'user')[0] ?? {};
  const tz = resolveTimeZone(userRow.timezone_id ?? fallbackTz);

  const likes = stampedWithComment(rowsOf(raw, 'match_likes'));
  const skips = stamps(rowsOf(raw, 'match_skips'));
  const roses = stampedWithComment(rowsOf(raw, 'match_roses'));
  const blocks = stamps(rowsOf(raw, 'match_blocks'));
  const matches = buildMatches(rowsOf(raw, 'chat_message'));

  const prompts = rowsOf(raw, 'profile_prompt_answers')
    .map((r) => ({ active: parseBool(r.active) ?? false, t: parseDate(r.timestamp), answer: r.answer ?? '', prompt: r.prompt }))
    .filter((p): p is Model['prompts'][number] => p.t !== null && p.answer.trim() !== '')
    .sort((a, b) => a.t.getTime() - b.t.getTime());
  const polls = rowsOf(raw, 'profile_prompt_polls')
    .map((r) => ({ active: parseBool(r.active) ?? false, t: parseDate(r.timestamp), options: parseJsonArray(r.options), prompt: r.prompt }))
    .filter((p): p is Model['polls'][number] => p.t !== null)
    .sort((a, b) => a.t.getTime() - b.t.getTime());
  const media = rowsOf(raw, 'user_media')
    .map((r) => ({ active: parseBool(r.active) ?? false, t: parseDate(r.timestamp), prompt: r.prompt, caption: r.caption }))
    .filter((p): p is Model['media'][number] => p.t !== null);
  const starters = rowsOf(raw, 'conversation_starters').map((r) => ({ t: parseDate(r.timestamp), tips: parseJsonArray(r.tip) }));

  const consent = raw.files.records_of_consent_history;
  const paywall = consent ? consent.filter((r) => r.type?.trim() === 'Paywall Action').length : null;
  const purchases = raw.purchases?.map((r) => ({ usd: parseUsd(r.usd_price), product: r.product_name })) ?? null;

  // asOf / firstEvent span all activity streams.
  let lo = Infinity;
  let hi = -Infinity;
  const see = (ms: number) => {
    if (ms < lo) lo = ms;
    if (ms > hi) hi = ms;
  };
  for (const x of likes) see(x.t.getTime());
  for (const x of roses) see(x.t.getTime());
  for (const d of skips) see(d.getTime());
  for (const d of blocks) see(d.getTime());
  for (const m of matches) {
    see(m.start.getTime());
    see(m.end.getTime());
  }
  for (const r of stamps(rowsOf(raw, 'chat_voice_note'))) see(r.getTime());
  if (raw.http && raw.http.length) {
    see(raw.http[0]);
    see(raw.http[raw.http.length - 1]);
  }
  const signup = parseDate(userRow.signup_timestamp);
  if (signup && signup.getTime() < lo) lo = signup.getTime();
  if (!Number.isFinite(hi)) hi = lo = Date.now();

  return {
    tz,
    asOf: new Date(hi),
    firstEvent: new Date(lo),
    user: {
      firstName: userRow.first_name?.trim() || null,
      lastName: userRow.last_name?.trim() || null,
      location: userRow.hinge_location?.trim() || null,
      signup,
      datingIntention: userRow.dating_intention?.trim() || null,
    },
    likes,
    skips,
    roses,
    blocks,
    matches,
    prompts,
    polls,
    media,
    starters,
    metroHistory: forwardFillMetro(rowsOf(raw, 'user_history')),
    paywall,
    purchases,
    http: raw.http,
  };
}
