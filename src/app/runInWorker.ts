import type { Report, WorkerOut } from './analyze';

export type AnalyzeError = Extract<WorkerOut, { type: 'error' }>;

/** Parse an export off the main thread. Rejects with an AnalyzeError. */
export function runInWorker(file: Blob, onProgress: (done: number, total: number) => void): Promise<Report> {
  const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  return new Promise<Report>((resolve, reject) => {
    w.onmessage = (ev: MessageEvent<WorkerOut>) => {
      const m = ev.data;
      if (m.type === 'progress') return onProgress(m.done, m.total);
      w.terminate();
      if (m.type === 'done') resolve(m.report);
      else reject(m);
    };
    w.onerror = (ev) => {
      w.terminate();
      reject({ type: 'error', code: 'unknown', missing: [], message: ev.message } satisfies AnalyzeError);
    };
    w.postMessage({ file });
  });
}
