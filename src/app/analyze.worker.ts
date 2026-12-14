/// <reference lib="webworker" />
import { analyze, type WorkerOut } from './analyze';

declare const self: DedicatedWorkerGlobalScope;

let last = 0;
self.onmessage = (e: MessageEvent<File>) => {
  void analyze(e.data, (m: WorkerOut) => {
    // Throttle progress to ~30 messages a second; always pass the final tick through.
    if (m.type === 'progress' && m.done < m.total) {
      const now = performance.now();
      if (now - last < 33) return;
      last = now;
    }
    self.postMessage(m);
  });
};
