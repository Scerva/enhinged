/// <reference lib="webworker" />
import { analyze, toError, type WorkerIn, type WorkerOut } from './analyze';

const post = (msg: WorkerOut) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg);

self.onmessage = async (ev: MessageEvent<WorkerIn>) => {
  try {
    const report = await analyze(ev.data.file, (done, total) => post({ type: 'progress', done, total }));
    post({ type: 'done', report });
  } catch (e) {
    post(toError(e));
  }
};
