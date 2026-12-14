import { runMetrics } from '../metrics';
import { buildModel } from '../model/buildModel';
import { ExportError, loadExport, type ExportErrorCode } from '../parse/loadExport';

import type { Report } from '../report/ReportPage';
export type { Report };

export type WorkerIn = { file: Blob };
export type WorkerOut =
  | { type: 'progress'; done: number; total: number }
  | { type: 'done'; report: Report }
  | { type: 'error'; code: ExportErrorCode | 'unknown'; missing: string[]; message: string };

export async function analyze(file: Blob, onProgress?: (done: number, total: number) => void): Promise<Report> {
  const raw = await loadExport(file, onProgress);
  const model = buildModel(raw);
  return {
    results: runMetrics(model),
    tz: model.tz,
    asOf: model.asOf,
    firstEvent: model.firstEvent,
    firstName: model.user.firstName,
  };
}

export function toError(e: unknown): Extract<WorkerOut, { type: 'error' }> {
  if (e instanceof ExportError) return { type: 'error', code: e.code, missing: e.missing, message: e.message };
  return { type: 'error', code: 'unknown', missing: [], message: e instanceof Error ? e.message : String(e) };
}
