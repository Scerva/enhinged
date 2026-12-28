import type { MetricId, Results } from '../metrics';
import { BANKS } from './banks';
import { pickCombos, type ComboLine } from './combos';
import { pickLine, type Bank } from './engine';
import { speak, type Voice } from './voice';

export type ReadoutRow = { id: MetricId; label: string; figure: string; text: string };
export type Readout = { combos: ComboLine[]; rows: ReadoutRow[] };

/** Every metric with a result gets one line; metrics that returned null are left out. */
export function readout(r: Results, seed: string, voice: Voice): Readout {
  const rows: ReadoutRow[] = [];
  for (const id of Object.keys(BANKS) as MetricId[]) {
    const v = r[id];
    if (v == null) continue;
    const b = BANKS[id] as unknown as Bank<typeof v>;
    const line = pickLine(b, v, `${seed}:${id}`, voice);
    if (!line) continue;
    rows.push({ id, label: speak(b.label, voice), figure: b.figure(v), text: line.text });
  }
  return { combos: pickCombos(r, seed, voice), rows };
}

/** A stable per-export seed: the same export always reads the same way. */
export const seedOf = (asOf: Date, r: Results) => `${asOf.getTime()}:${r.funnel?.likes ?? 0}:${r.funnel?.matches ?? 0}`;
