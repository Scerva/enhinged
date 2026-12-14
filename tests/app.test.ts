import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { makeFixtureZip } from '../scripts/makeFixture';
import { analyze, type WorkerOut } from '../src/app/analyze';
import { errorCopy, listOf } from '../src/app/errors';

const run = async (data: Uint8Array) => {
  const out: WorkerOut[] = [];
  await analyze(data, (m) => out.push(m));
  return out;
};

describe('analyze', () => {
  it('walks opening → reading → crunching → done on a good export', async () => {
    const { zip } = await makeFixtureZip();
    const out = await run(zip);
    const stages = out.filter((m) => m.type === 'stage').map((m) => (m as { stage: string }).stage);
    expect(stages).toEqual(['opening', 'reading', 'crunching']);
    const prog = out.filter((m) => m.type === 'progress') as { done: number; total: number }[];
    expect(prog.length).toBeGreaterThan(1);
    expect(prog.at(-1)!.done).toBe(prog.at(-1)!.total);
    const last = out.at(-1)!;
    expect(last.type).toBe('done');
    // The worker posts this across a structured clone; it must survive one.
    expect(() => structuredClone(last)).not.toThrow();
  });

  it('turns ExportErrors into error messages instead of throwing', async () => {
    const out = await run(new TextEncoder().encode('not a zip'));
    expect(out.at(-1)).toEqual({ type: 'error', code: 'not-zip', missing: [] });
  });

  it('passes missing file names through', async () => {
    const z = new JSZip();
    z.file('chat_message.csv', 'message,action,timestamp,match_id\n');
    const out = await run(await z.generateAsync({ type: 'uint8array' }));
    expect(out.at(-1)).toMatchObject({ code: 'missing-files', missing: ['match_likes.csv', 'match_skips.csv'] });
  });
});

describe('errorCopy', () => {
  it('has a title, body and at least one fix for every code', () => {
    for (const code of ['not-zip', 'not-hinge', 'old-format', 'missing-files', 'unknown'] as const) {
      const c = errorCopy(code, ['a.csv']);
      expect(c.title).toBeTruthy();
      expect(c.body).toBeTruthy();
      expect(c.fix.length).toBeGreaterThan(0);
    }
  });
  it('names the missing files in plain English', () => {
    expect(errorCopy('missing-files', ['match_likes.csv', 'match_skips.csv']).body).toContain('match_likes.csv and match_skips.csv');
    expect(listOf(['a', 'b', 'c'])).toBe('a, b and c');
  });
});
