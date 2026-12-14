import JSZip from 'jszip';
import { parseCsv, type Row } from './csv';
import { HttpTimestampScanner } from './httpLog';

/**
 * Only these columns are ever read out of the export. Anything else (phone numbers, email,
 * birthday, IPs, harm reports, selfies, sensitive profile fields) is dropped at parse time.
 */
export const FILE_COLUMNS = {
  user: ['timezone_id', 'signup_timestamp', 'dating_intention', 'first_name', 'last_name', 'hinge_location'],
  user_history: ['timestamp', 'metro_area'],
  match_likes: ['timestamp', 'comment'],
  match_skips: ['timestamp'],
  match_roses: ['timestamp', 'comment'],
  match_blocks: ['timestamp'],
  chat_message: ['message', 'action', 'timestamp', 'match_id', 'has_quote'],
  chat_voice_note: ['timestamp', 'action', 'match_id'],
  profile_prompt_answers: ['active', 'timestamp', 'answer', 'prompt'],
  profile_prompt_polls: ['active', 'timestamp', 'options', 'prompt'],
  user_media: ['active', 'timestamp', 'prompt', 'caption'],
  conversation_starters: ['timestamp', 'tip'],
  records_of_consent_history: ['timestamp', 'type'],
} as const;

export type FileId = keyof typeof FILE_COLUMNS;
export const REQUIRED: FileId[] = ['chat_message', 'match_likes', 'match_skips'];
const STORE_RE = /^store_.*purchases\.csv$/;
const HTTP = 'app_http_requests.csv';

export type RawExport = {
  files: Partial<Record<FileId, Row[]>>;
  /** Rows from every store_*_purchases.csv, or null when there are no store files. */
  purchases: Row[] | null;
  /** Sorted epoch-ms timestamps from app_http_requests.csv, or null when absent. */
  http: Float64Array | null;
};

export type ExportErrorCode = 'not-zip' | 'not-hinge' | 'old-format' | 'missing-files';

export class ExportError extends Error {
  constructor(
    readonly code: ExportErrorCode,
    readonly missing: string[] = [],
  ) {
    super(code === 'missing-files' ? `missing-files: ${missing.join(', ')}` : code);
  }
}

export type Progress = (done: number, total: number) => void;

const basename = (p: string) => p.slice(p.lastIndexOf('/') + 1).toLowerCase();
const sizeOf = (f: JSZip.JSZipObject): number =>
  // jszip keeps the uncompressed size on an internal field; fine to fall back to 0.
  (f as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0;

function pick(rows: Row[], cols: readonly string[]): Row[] {
  return rows.map((r) => {
    const o: Row = {};
    for (const c of cols) o[c] = r[c] ?? null;
    return o;
  });
}

/** Index every file in the zip by lowercase basename. Nesting varies between exports. */
function indexZip(zip: JSZip): Map<string, JSZip.JSZipObject> {
  const byName = new Map<string, JSZip.JSZipObject>();
  zip.forEach((path, f) => {
    if (f.dir || path.startsWith('__MACOSX/') || path.includes('/__MACOSX/')) return;
    const b = basename(path);
    if (b.startsWith('._')) return;
    if (!byName.has(b)) byName.set(b, f);
  });
  return byName;
}

/** jszip's StreamHelper; present at runtime but missing from its type definitions. */
type ZipStream = {
  on(ev: 'data', cb: (chunk: Uint8Array) => void): ZipStream;
  on(ev: 'error', cb: (e: unknown) => void): ZipStream;
  on(ev: 'end', cb: () => void): ZipStream;
  resume(): ZipStream;
};

async function streamHttp(f: JSZip.JSZipObject, onBytes: (n: number) => void): Promise<Float64Array> {
  const scanner = new HttpTimestampScanner();
  const decoder = new TextDecoder('utf-8');
  await new Promise<void>((resolve, reject) => {
    (f as unknown as { internalStream(type: 'uint8array'): ZipStream }).internalStream('uint8array')
      .on('data', (chunk: Uint8Array) => {
        scanner.push(decoder.decode(chunk, { stream: true }));
        onBytes(chunk.length);
      })
      .on('error', reject)
      .on('end', () => {
        scanner.push(decoder.decode());
        resolve();
      })
      .resume();
  });
  return scanner.finish();
}

/** Read a Hinge export zip. Throws ExportError for anything that isn't a usable export. */
export async function loadExport(data: ArrayBuffer | Uint8Array | Blob, onProgress?: Progress): Promise<RawExport> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch {
    throw new ExportError('not-zip');
  }
  const byName = indexZip(zip);
  const known = (Object.keys(FILE_COLUMNS) as FileId[]).filter((id) => byName.has(`${id}.csv`));

  if (!byName.has('chat_message.csv') && byName.has('matches.json')) throw new ExportError('old-format');
  if (known.length === 0) throw new ExportError('not-hinge');
  const missing = REQUIRED.filter((id) => !byName.has(`${id}.csv`));
  if (missing.length) throw new ExportError('missing-files', missing.map((m) => `${m}.csv`));

  const storeFiles = [...byName.entries()].filter(([b]) => STORE_RE.test(b)).map(([, f]) => f);
  const httpFile = byName.get(HTTP);
  const total =
    known.reduce((s, id) => s + sizeOf(byName.get(`${id}.csv`)!), 0) +
    storeFiles.reduce((s, f) => s + sizeOf(f), 0) +
    (httpFile ? sizeOf(httpFile) : 0);
  let done = 0;
  const tick = (n: number) => {
    done += n;
    onProgress?.(Math.min(done, total), total);
  };
  onProgress?.(0, total);

  const files: RawExport['files'] = {};
  for (const id of known) {
    const f = byName.get(`${id}.csv`)!;
    files[id] = pick(parseCsv(await f.async('string')), FILE_COLUMNS[id]);
    tick(sizeOf(f));
  }

  let purchases: Row[] | null = null;
  if (storeFiles.length) {
    purchases = [];
    for (const f of storeFiles) {
      purchases.push(...pick(parseCsv(await f.async('string')), ['usd_price', 'product_name']));
      tick(sizeOf(f));
    }
  }

  const http = httpFile ? await streamHttp(httpFile, tick) : null;
  onProgress?.(total, total);
  return { files, purchases, http };
}
