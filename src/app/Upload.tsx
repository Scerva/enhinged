import { useRef, useState } from 'react';
import type { AnalyzeError } from './runInWorker';

const MESSAGES: Record<AnalyzeError['code'], string> = {
  'not-zip': 'That file isn’t a zip. Hinge sends your export as a .zip file.',
  'not-hinge': 'That zip doesn’t look like a Hinge export.',
  'old-format': 'That is an older Hinge export format, which this report doesn’t read. Request a fresh export from Hinge.',
  'missing-files': 'The export is missing files the report needs',
  unknown: 'Something went wrong reading the export.',
};

export function errorText(e: AnalyzeError): string {
  if (e.code === 'missing-files') return `${MESSAGES[e.code]}: ${e.missing.join(', ')}.`;
  if (e.code === 'unknown') return `${MESSAGES.unknown} (${e.message})`;
  return MESSAGES[e.code];
}

/**
 * Set VITE_SAMPLE at build time to the path of a JSON file ({ "path/in/zip.csv": "csv text" }) to offer
 * a sample export. JSON rather than a zip so hosts that refuse archives can still serve it.
 */
const SAMPLE = import.meta.env.VITE_SAMPLE as string | undefined;

async function loadSample(url: string): Promise<File> {
  const [{ default: JSZip }, files] = await Promise.all([import('jszip'), fetch(url).then((r) => r.json() as Promise<Record<string, string>>)]);
  const zip = new JSZip();
  for (const [path, body] of Object.entries(files)) zip.file(path, body);
  return new File([await zip.generateAsync({ type: 'blob' })], 'sample-export.zip');
}

export function Upload(props: { onFile: (f: File) => void; progress: number | null; error: AnalyzeError | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const busy = props.progress != null;
  return (
    <main className="upload">
      <p className="kicker">Performance Review</p>
      <h1>Your Hinge, by the numbers</h1>
      <p className="lede">
        Drop the zip Hinge emailed you (Settings → Download My Data). Everything is computed in this tab; the file never leaves
        your computer.
      </p>
      <div
        className={`drop ${over ? 'over' : ''} ${busy ? 'busy' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => !busy && input.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && !busy && input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const f = e.dataTransfer.files[0];
          if (f && !busy) props.onFile(f);
        }}
      >
        {busy ? (
          <>
            <span>Reading your export… {Math.round(props.progress! * 100)}%</span>
            <div className="progress">
              <div style={{ width: `${props.progress! * 100}%` }} />
            </div>
          </>
        ) : (
          <span>Drop export.zip here, or click to choose it</span>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept=".zip,application/zip"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) props.onFile(f);
          e.target.value = '';
        }}
      />
      {SAMPLE && !busy && (
        <p className="sample">
          No export handy?{' '}
          <button
            className="link"
            onClick={async () => props.onFile(await loadSample(SAMPLE))}
          >
            Try it with made-up sample data
          </button>
        </p>
      )}
      {props.error && (
        <p className="error" role="alert">
          {errorText(props.error)}
        </p>
      )}
    </main>
  );
}
