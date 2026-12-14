import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { hourLabel, peakWindow, windowLabel } from '../src/lib/hours';
import { Localizer, parseTs, resolveTimeZone } from '../src/lib/time';
import { parseCsv } from '../src/parse/csv';
import { HttpTimestampScanner, scanHttpTimestamps } from '../src/parse/httpLog';
import { ExportError, loadExport } from '../src/parse/loadExport';

describe('parseTs', () => {
  const t = Date.UTC(2025, 2, 1, 12, 5, 7);
  it.each([
    ['2025-03-01T12:05:07Z', t],
    ['2025-03-01T12:05:07.000Z', t],
    ['2025-03-01T12:05:07.250Z', t + 250],
    ['2025-03-01T12:05:07.250123Z', t + 250],
    ['2025-03-01 12:05:07', t],
    ['2025-03-01T12:05:07', t],
    ['2025-03-01T07:05:07-05:00', t],
    ['2025-03-01T13:05:07+0100', t],
    ['  2025-03-01T12:05:07Z ', t],
  ])('%s', (s, want) => expect(parseTs(s)).toBe(want));
  it('rejects junk', () => {
    expect(parseTs('')).toBeNaN();
    expect(parseTs(null)).toBeNaN();
    expect(parseTs('not a date')).toBeNaN();
  });
});

describe('Localizer', () => {
  const ny = new Localizer('America/New_York');
  it('applies EST and EDT', () => {
    expect(ny.hour(Date.UTC(2025, 0, 15, 14))).toBe(9);
    expect(ny.hour(Date.UTC(2025, 6, 15, 14))).toBe(10);
    expect(ny.dayKey(Date.UTC(2025, 0, 1, 3))).toBe('2024-12-31');
  });
  it('switches exactly at the DST boundary', () => {
    // 2025-03-09 07:00Z is 3:00 EDT; one minute earlier is 1:59 EST.
    expect(ny.hour(Date.UTC(2025, 2, 9, 7))).toBe(3);
    expect(ny.hour(Date.UTC(2025, 2, 9, 6, 59))).toBe(1);
  });
  it('falls back to the runtime zone for junk', () => {
    expect(resolveTimeZone('Not/AZone')).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
    expect(resolveTimeZone('Europe/London')).toBe('Europe/London');
  });
});

describe('hour formatting', () => {
  it.each([
    [6, '6–9 a.m.'],
    [9, '9 a.m.–12 p.m.'],
    [11, '11 a.m.–2 p.m.'],
    [13, '1–4 p.m.'],
    [20, '8–11 p.m.'],
    [21, '9 p.m.–12 a.m.'],
    [22, '10 p.m.–1 a.m.'],
    [0, '12–3 a.m.'],
  ])('window at %i', (h, want) => expect(windowLabel(h)).toBe(want));
  it('labels single hours', () => {
    expect(hourLabel(0)).toBe('12 a.m.');
    expect(hourLabel(12)).toBe('12 p.m.');
    expect(hourLabel(18)).toBe('6 p.m.');
  });
  it('finds circular peaks, earliest on ties', () => {
    const h = new Array(24).fill(0);
    h[23] = 1;
    h[0] = 1;
    h[1] = 1;
    expect(peakWindow(h)).toEqual({ start: 23, sum: 3 });
    expect(peakWindow(new Array(24).fill(1)).start).toBe(0);
  });
});

describe('parseCsv', () => {
  it('handles quoted multi-line fields, escaped quotes, blanks and BOM', () => {
    const rows = parseCsv('﻿a,b,c\n1,"line one\nline two, ""quoted""",\n\n2,,x\n');
    expect(rows).toEqual([
      { a: '1', b: 'line one\nline two, "quoted"', c: null },
      { a: '2', b: null, c: 'x' },
    ]);
  });
});

describe('HttpTimestampScanner', () => {
  const text =
    'method,"url",timestamp,status\r\n' +
    'GET,"/a?x=1,2",2025-01-01T00:00:02Z,200\r\n' +
    'POST,"/b\nmulti ""line""",2025-01-01T00:00:01.5Z,201\r\n' +
    'GET,/c,2025-01-01 00:00:03,200';
  const want = [Date.UTC(2025, 0, 1, 0, 0, 1, 500), Date.UTC(2025, 0, 1, 0, 0, 2), Date.UTC(2025, 0, 1, 0, 0, 3)];

  it('keeps only sorted timestamps', () => {
    expect([...scanHttpTimestamps(text)]).toEqual(want);
  });
  it('gives the same answer for every chunk boundary', () => {
    for (let cut = 1; cut < text.length; cut++) {
      const s = new HttpTimestampScanner();
      s.push(text.slice(0, cut));
      s.push(text.slice(cut));
      expect([...s.finish()]).toEqual(want);
    }
  });
});

describe('loadExport errors', () => {
  const zipOf = async (files: Record<string, string>) => {
    const z = new JSZip();
    for (const [p, b] of Object.entries(files)) z.file(p, b);
    return z.generateAsync({ type: 'uint8array' });
  };
  const codeOf = async (data: Uint8Array) => {
    try {
      await loadExport(data);
      return 'ok';
    } catch (e) {
      return e instanceof ExportError ? e.code : String(e);
    }
  };

  it('rejects a file that is not a zip', async () => {
    expect(await codeOf(new TextEncoder().encode('hello, I am a PDF'))).toBe('not-zip');
  });
  it('rejects a zip with no Hinge files', async () => {
    expect(await codeOf(await zipOf({ 'photos/cat.jpg': 'x' }))).toBe('not-hinge');
  });
  it('detects the older matches.json format', async () => {
    expect(await codeOf(await zipOf({ 'export/matches.json': '[]', 'export/user.json': '{}' }))).toBe('old-format');
  });
  it('names missing required files', async () => {
    try {
      await loadExport(await zipOf({ 'a/b/chat_message.csv': 'message,action,timestamp,match_id\n' }));
      expect.unreachable();
    } catch (e) {
      expect((e as ExportError).code).toBe('missing-files');
      expect((e as ExportError).missing).toEqual(['match_likes.csv', 'match_skips.csv']);
    }
  });
  it('accepts the three required files alone, at any depth', async () => {
    const data = await zipOf({
      'x/chat_message.csv': 'message,action,timestamp,match_id\nhi,sent,2025-01-01T00:00:00Z,m1\n',
      'x/y/z/match_likes.csv': 'timestamp,comment\n',
      'match_skips.csv': 'timestamp\n',
    });
    const raw = await loadExport(data);
    expect(raw.files.chat_message).toHaveLength(1);
    expect(raw.http).toBeNull();
    expect(raw.purchases).toBeNull();
  });
});

describe('redactPhones', async () => {
  const { redactPhones } = await import('../src/model/buildModel');
  it('masks anything shaped like a phone number in an opener', () => {
    expect(redactPhones('call me 415-555-0123 or (212) 555 0199')).toBe('call me [number] or ([number]');
    expect(redactPhones('hey there')).toBe('hey there');
  });
});
