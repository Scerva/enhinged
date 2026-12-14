import { useCallback, useEffect, useRef, useState } from "react";
import type { Results } from "../metrics";
import type { Model } from "../model/types";
import type { ExportErrorCode } from "../parse/loadExport";
import type { Stage, WorkerOut } from "./analyze";
import { ReportPage } from "../report/ReportPage";
import { errorCopy } from "./errors";
import { NumberField } from "./NumberField";
import { loadSample, SAMPLE } from "./sample";

type State =
  | { kind: "idle" }
  | {
      kind: "loading";
      fileName: string;
      stage: Stage;
      done: number;
      total: number;
    }
  | {
      kind: "error";
      fileName: string;
      code: ExportErrorCode | "unknown";
      missing: string[];
      detail?: string;
    }
  | { kind: "done"; fileName: string; model: Model; results: Results };

export function App() {
  const [state, setState] = useState<State>({ kind: "idle" });
  const worker = useRef<Worker | null>(null);

  const stop = useCallback(() => {
    worker.current?.terminate();
    worker.current = null;
  }, []);
  useEffect(() => stop, [stop]);

  const start = useCallback(
    (file: File) => {
      stop();
      const w = new Worker(new URL("./analyze.worker.ts", import.meta.url), {
        type: "module",
      });
      worker.current = w;
      const fileName = file.name;
      setState({
        kind: "loading",
        fileName,
        stage: "opening",
        done: 0,
        total: 0,
      });
      w.onmessage = (e: MessageEvent<WorkerOut>) => {
        const m = e.data;
        if (m.type === "stage")
          setState((s) =>
            s.kind === "loading" ? { ...s, stage: m.stage } : s,
          );
        else if (m.type === "progress")
          setState((s) =>
            s.kind === "loading" ? { ...s, done: m.done, total: m.total } : s,
          );
        else {
          stop();
          setState(
            m.type === "done"
              ? { kind: "done", fileName, model: m.model, results: m.results }
              : { kind: "error", fileName, ...m },
          );
        }
      };
      w.onerror = (e) => {
        stop();
        setState({
          kind: "error",
          fileName,
          code: "unknown",
          missing: [],
          detail: e.message,
        });
      };
      w.postMessage(file);
    },
    [stop],
  );

  const reset = useCallback(() => {
    stop();
    setState({ kind: "idle" });
  }, [stop]);

  if (state.kind === "done") {
    const { model, results } = state;
    return (
      <ReportPage
        report={{
          results,
          tz: model.tz,
          asOf: model.asOf,
          firstEvent: model.firstEvent,
          firstName: model.user.firstName,
        }}
        onReset={reset}
      />
    );
  }

  return (
    <main className="shell">
      {state.kind === "idle" && <Picker onFile={start} />}
      {state.kind === "loading" && <Loading {...state} onCancel={reset} />}
      {state.kind === "error" && <ErrorScreen {...state} onRetry={reset} />}
    </main>
  );
}

function Picker({ onFile }: { onFile: (f: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <section className="panel">
      <div className="screen">
        <h1>Submit your export for refinement</h1>
        <p className="lede">
          The <code>.zip</code> Hinge emailed you is processed on this terminal
          only. Nothing leaves the room.
        </p>
        <div
          className={`drop${over ? " over" : ""}`}
          role="button"
          tabIndex={0}
          onClick={() => input.current?.click()}
          onKeyDown={(e) =>
            (e.key === "Enter" || e.key === " ") &&
            (e.preventDefault(), input.current?.click())
          }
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
          <NumberField />
          <span className="drop-label">
            <span className="drop-main">Drop export.zip</span>
            <span className="drop-sub">or select a file</span>
          </span>
        </div>
        <input
          ref={input}
          type="file"
          accept=".zip,application/zip,application/x-zip-compressed"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) onFile(f);
          }}
        />
        <details className="how">
          <summary>Don't have your export yet?</summary>
          <p>
            In the Hinge app, open Settings and choose Download My Data. Hinge
            emails you a link to a <code>.zip</code>, usually within a day or
            two. See{" "}
            <a
              href="https://help.hinge.co/hc/en-us/articles/360011235813"
              target="_blank"
              rel="noreferrer"
            >
              Hinge's help page
            </a>
            .
          </p>
        </details>
        {SAMPLE && (
          <p className="how">
            <button
              className="link"
              onClick={async () => onFile(await loadSample(SAMPLE!))}
            >
              Refine a sample file instead
            </button>
          </p>
        )}
      </div>
    </section>
  );
}

const STAGE_LABEL: Record<Stage, string> = {
  opening: "Opening the file",
  reading: "Sorting your records",
  crunching: "Refining the numbers",
};

function Loading({
  stage,
  done,
  total,
  onCancel,
}: {
  stage: Stage;
  done: number;
  total: number;
  onCancel: () => void;
}) {
  const determinate = stage === "reading" && total > 0;
  const pct = determinate ? Math.round((done / total) * 100) : null;
  return (
    <section className="panel">
      <div className="screen">
        <h1>{STAGE_LABEL[stage]}…</h1>
        <div
          className={`bar${determinate ? "" : " indeterminate"}`}
          role="progressbar"
          aria-label={STAGE_LABEL[stage]}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct ?? undefined}
        >
          <div
            className="fill"
            style={determinate ? { width: `${pct}%` } : undefined}
          />
        </div>
        <div className="bar-meta mono">
          <span>
            {determinate
              ? `${fmtMb(done)} of ${fmtMb(total)} · ${pct}%`
              : "\u00a0"}
          </span>
        </div>
        <button className="ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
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
  code: ExportErrorCode | "unknown";
  missing: string[];
  detail?: string;
  onRetry: () => void;
}) {
  const c = errorCopy(code, missing, fileName);
  return (
    <section className="panel error" role="alert">
      <div className="screen">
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
      </div>
    </section>
  );
}

const fmtMb = (b: number) => `${(b / 1_048_576).toFixed(1)} MB`;
