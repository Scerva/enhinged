import { runMetrics, type Results } from '../metrics';
import { buildModel } from '../model/buildModel';
import type { Model } from '../model/types';
import { ExportError, loadExport, type ExportErrorCode } from '../parse/loadExport';

export type Stage = 'opening' | 'reading' | 'crunching';

/** Messages the analysis worker posts back. Everything here survives structured clone. */
export type WorkerOut =
  | { type: 'stage'; stage: Stage }
  | { type: 'progress'; done: number; total: number }
  | { type: 'done'; model: Model; results: Results }
  | { type: 'error'; code: ExportErrorCode | 'unknown'; missing: string[]; detail?: string };

/** zip → model → metrics, reporting each step. Never throws; failures become an 'error' message. */
export async function analyze(file: Blob | ArrayBuffer | Uint8Array, post: (m: WorkerOut) => void): Promise<void> {
  try {
    post({ type: 'stage', stage: 'opening' });
    let reading = false;
    const raw = await loadExport(file, (done, total) => {
      if (!reading) {
        reading = true;
        post({ type: 'stage', stage: 'reading' });
      }
      post({ type: 'progress', done, total });
    });
    post({ type: 'stage', stage: 'crunching' });
    const model = buildModel(raw);
    const results = runMetrics(model);
    post({ type: 'done', model, results });
  } catch (e) {
    if (e instanceof ExportError) post({ type: 'error', code: e.code, missing: e.missing });
    else post({ type: 'error', code: 'unknown', missing: [], detail: e instanceof Error ? e.message : String(e) });
  }
}
