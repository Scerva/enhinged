/**
 * Prints every metric for a real export: `npm run validate [path]`, default real-data/export.zip
 * (gitignored). Compare against the appendix of the spec.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runMetrics } from '../src/metrics';
import { buildModel } from '../src/model/buildModel';
import { loadExport } from '../src/parse/loadExport';

const path = resolve(process.argv[2] ?? 'real-data/export.zip');
const t0 = performance.now();
const raw = await loadExport(readFileSync(path));
const t1 = performance.now();
const model = buildModel(raw);
const r = runMetrics(model);
const t2 = performance.now();

const round = (_k: string, v: unknown) =>
  typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 10000) / 10000 : v instanceof Date ? v.toISOString() : v;
const sent = model.matches.reduce((s, m) => s + m.nSent, 0);
const recv = model.matches.reduce((s, m) => s + m.nRecv, 0);

console.log(`Export: ${path}`);
console.log(`Timezone: ${model.tz} · ${model.firstEvent.toISOString()} → ${model.asOf.toISOString()}`);
console.log(`Likes ${model.likes.length} · skips ${model.skips.length} · roses ${model.roses.length} · blocks ${model.blocks.length}`);
console.log(`Messages ${sent + recv} (sent ${sent} / received ${recv}) · HTTP requests ${raw.http?.length ?? 0}`);
console.log(`Parse ${(t1 - t0).toFixed(0)} ms · model + metrics ${(t2 - t1).toFixed(0)} ms\n`);
for (const [id, v] of Object.entries(r)) {
  const slim = id === 'timing' && v ? { ...v, swipeShare: undefined, herShare: undefined } : v;
  console.log(`${id}: ${JSON.stringify(slim, round, 1).replace(/\n\s*/g, ' ')}\n`);
}
