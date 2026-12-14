import { useCallback, useEffect, useRef, useState } from 'react';
import type { Results } from '../metrics';
import type { Model } from '../model/types';
import type { ExportErrorCode } from '../parse/loadExport';
import type { Stage, WorkerOut } from './analyze';
import { errorCopy } from './errors';

type State =
  | { kind: 'idle' }
  | { kind: 'loading'; fileName: string; stage: Stage; done: number; total: number }
  | { kind: 'error'; fileName: string; code: ExportErrorCode | 'unknown'; missing: string[]; detail?: string }
  | { kind: 'done'; fileName: string; model: Model; results: Results };

export function App() {
  const [state, setState] = useState<State>({ kind: 'idle' });
  const worker = useRef<Worker | null>(null);

  const stop = useCallback(() => {
    worker.current?.terminate();
    worker.current = null;
  }, []);
  useEffect(() => stop, [stop]);

  const start = useCallback(
    (file: File) => {
      stop();
      const w = new Worker(new URL('./analyze.worker.ts', import.meta.url), { type: 'module' });
      worker.current = w;
      const fileName = file.name;
      setState({ kind: 'loading', fileName, stage: 'opening', done: 0, total: 0 });
      w.onmessage = (e: MessageEvent<WorkerOut>) => {
        const m = e.data;
        if (m.type === 'stage') setState((s) => (s.kind === 'loading' ? { ...s, stage: m.stage } : s));
        else if (m.type === 'progress') setState((s) => (s.kind === 'loading' ? { ...s, done: m.done, total: m.total } : s));
        else {
          stop();
          setState(m.type === 'done' ? { kind: 'done', fileName, model: m.model, results: m.results } : { kind: 'error', fileName, ...m });
        }
      };
      w.onerror = (e) => {
        stop();
        setState({ kind: 'error', fileName, code: 'unknown', missing: [], detail: e.message });
      };
      w.postMessage(file);
    },
    [stop],
  );

  const reset = useCallback(() => {
    stop();
    setState({ kind: 'idle' });
  }, [stop]);

  return (
    <main className="shell">
      <header className="masthead">
        <span className="mark">Performance Review</span>
        <span className="tag">Hinge export analysis</span>
      </header>
      {state.kind === 'idle' && <Picker onFile={start} />}
      {state.kind === 'loading' && <Loading {...state} onCancel={reset} />}
      {state.kind === 'error' && <ErrorScreen {...state} onRetry={reset} />}
      {state.kind === 'done' && <Loaded model={state.model} fileName={state.fileName} onReset={reset} />}
    </main>
  );
}

function Picker({ onFile }: { onFile: (f: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <section className="panel">
      <h1>Upload your Hinge export</h1>
      <p className="lede">
        Pick the <code>.zip</code> Hinge emailed you. It's read here in your browser and never uploaded anywhere.
      </p>
      <div
        className={`drop${over ? ' over' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => input.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), input.current?.click())}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const f = e.dataTransfer.files[0];
          if (f) onFile(f);
        }}
      >
        <span className="drop-main">Drop export.zip here</span>
        <span className="drop-sub">or click to choose a file</span>
      </div>
      <input
        ref={input}
        type="file"
        accept=".zip,application/zip,application/x-zip-compressed"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) onFile(f);
        }}
      />
      <details className="how">
        <summary>Don't have your export yet?</summary>
        <p>
          In the Hinge app, open Settings and choose Download My Data. Hinge emails you a link to a <code>.zip</code>,
          usually within a day or two. See{' '}
          <a href="https://help.hinge.co/hc/en-us/articles/360011235813" target="_blank" rel="noreferrer">
            Hinge's help page
          </a>
          .
        </p>
      </details>
    </section>
  );
}

const STAGE_LABEL: Record<Stage, string> = {
  opening: 'Opening the zip',
  reading: 'Reading your files',
  crunching: 'Crunching the numbers',
};

function Loading({ fileName, stage, done, total, onCancel }: { fileName: string; stage: Stage; done: number; total: number; onCancel: () => void }) {
  const determinate = stage === 'reading' && total > 0;
  const pct = determinate ? Math.round((done / total) * 100) : null;
  return (
    <section className="panel">
      <h1>{STAGE_LABEL[stage]}…</h1>
      <p className="lede mono">{fileName}</p>
      <div
        className={`bar${determinate ? '' : ' indeterminate'}`}
        role="progressbar"
        aria-label={STAGE_LABEL[stage]}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct ?? undefined}
      >
        <div className="fill" style={determinate ? { width: `${pct}%` } : undefined} />
      </div>
      <div className="bar-meta mono">
        <span>
          {(['opening', 'reading', 'crunching'] as Stage[]).indexOf(stage) + 1} of 3
        </span>
        <span>{determinate ? `${fmtMb(done)} of ${fmtMb(total)} · ${pct}%` : ''}</span>
      </div>
      <button className="ghost" onClick={onCancel}>
        Cancel
      </button>
    </section>
  );
}

function ErrorScreen({
  fileName,
  code,
  missing,
  detail,
  onRetry,
}: {
  fileName: string;
  code: ExportErrorCode | 'unknown';
  missing: string[];
  detail?: string;
  onRetry: () => void;
}) {
  const c = errorCopy(code, missing, fileName);
  return (
    <section className="panel error" role="alert">
      <span className="eyebrow mono">Couldn't read {fileName}</span>
      <h1>{c.title}</h1>
      <p className="lede">{c.body}</p>
      {missing.length > 0 && (
        <ul className="missing mono">
          {missing.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
      <h2>What to do</h2>
      <ol className="fix">
        {c.fix.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ol>
      {detail && (
        <details className="how">
          <summary>Technical detail</summary>
          <pre className="mono">{detail}</pre>
        </details>
      )}
      <button className="primary" onClick={onRetry}>
        Choose another file
      </button>
    </section>
  );
}

function Loaded({ model, fileName, onReset }: { model: Model; fileName: string; onReset: () => void }) {
  const sent = model.matches.reduce((s, m) => s + m.nSent, 0);
  const recv = model.matches.reduce((s, m) => s + m.nRecv, 0);
  const day = (d: Date) => d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric', timeZone: model.tz });
  return (
    <section className="panel">
      <span className="eyebrow mono">{fileName}</span>
      <h1>Export loaded</h1>
      <p className="lede">
        {day(model.firstEvent)} to {day(model.asOf)}, in {model.tz}.
      </p>
      <dl className="stats">
        <Stat label="Likes sent" value={model.likes.length} />
        <Stat label="Matches" value={model.matches.length} />
        <Stat label="Messages" value={sent + recv} />
      </dl>
      <p className="note">The full report is the next piece of work.</p>
      <button className="ghost" onClick={onReset}>
        Load a different export
      </button>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd className="mono">{value.toLocaleString()}</dd>
    </div>
  );
}

const fmtMb = (b: number) => `${(b / 1_048_576).toFixed(1)} MB`;
