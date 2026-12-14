import Papa from 'papaparse';

export type Row = Record<string, string | null>;

/** Parse a CSV with a header row. Empty strings become null. Handles quoted multi-line fields. */
export function parseCsv(text: string): Row[] {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const out = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });
  return out.data.map((r) => {
    const row: Row = {};
    for (const k in r) {
      const v = r[k];
      row[k] = v === undefined || v === null || v === '' ? null : v;
    }
    return row;
  });
}

export function parseBool(v: string | null | undefined): boolean | null {
  if (v == null) return null;
  const s = v.trim().toLowerCase();
  if (s === 'true') return true;
  if (s === 'false') return false;
  return null;
}

/** Parse a JSON array of strings, tolerating junk. */
export function parseJsonArray(v: string | null | undefined): string[] {
  if (!v) return [];
  try {
    const x = JSON.parse(v);
    return Array.isArray(x) ? x.filter((s) => typeof s === 'string') : [];
  } catch {
    return [];
  }
}

/** Parse a price like "11.99" or "$11.99". */
export function parseUsd(v: string | null | undefined): number | null {
  if (!v) return null;
  const n = Number(v.replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? n : null;
}
