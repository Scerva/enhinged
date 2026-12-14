import { makeFixtureZip, type FixtureTruth } from '../scripts/makeFixture';
import { runMetrics, type Results } from '../src/metrics';
import { buildModel } from '../src/model/buildModel';
import type { Model } from '../src/model/types';
import { loadExport } from '../src/parse/loadExport';

export type Loaded = { model: Model; r: Results; truth: FixtureTruth; progress: [number, number][] };

let cached: Promise<Loaded> | null = null;

/** Build fixture A once per test file: zip → loadExport → buildModel → runMetrics. */
export function loadFixtureA(): Promise<Loaded> {
  cached ??= (async () => {
    const { zip, truth } = await makeFixtureZip();
    const progress: [number, number][] = [];
    const raw = await loadExport(zip, (d, t) => progress.push([d, t]));
    const model = buildModel(raw, 'UTC');
    return { model, r: runMetrics(model), truth, progress };
  })();
  return cached;
}
