import { parseTs } from '../lib/time';

/**
 * Streaming scanner for app_http_requests.csv. Feed it text chunks in order; it keeps only the
 * `timestamp` column as epoch ms. Understands quoted fields (with commas, quotes and newlines),
 * so a URL column can't throw it off. Never holds more than one row of text.
 */
export class HttpTimestampScanner {
  private header: string[] | null = null;
  private tsCol = -1;
  private field = 0;
  private inQuotes = false;
  private quotePending = false; // saw a quote inside a quoted field; next char decides
  private cur = '';
  private headerCur: string[] = [];
  private rowHasContent = false;
  private buf = new Float64Array(1 << 16);
  private len = 0;

  push(chunk: string): void {
    for (let i = 0; i < chunk.length; i++) {
      const c = chunk.charCodeAt(i);
      if (this.inQuotes) {
        if (this.quotePending) {
          this.quotePending = false;
          if (c === 34) {
            this.addChar('"');
            continue;
          }
          this.inQuotes = false;
          // fall through to unquoted handling of c
        } else if (c === 34) {
          this.quotePending = true;
          continue;
        } else {
          this.addCharCode(chunk, i, c);
          continue;
        }
      }
      if (c === 34) {
        this.inQuotes = true;
        this.rowHasContent = true;
      } else if (c === 44) {
        this.endField();
      } else if (c === 10) {
        this.endRow();
      } else if (c === 13) {
        // ignore; \n ends the row
      } else {
        this.addCharCode(chunk, i, c);
      }
    }
  }

  /** Flush the last row and return sorted timestamps. */
  finish(): Float64Array {
    if (this.quotePending) {
      this.quotePending = false;
      this.inQuotes = false;
    }
    if (this.rowHasContent || this.cur) this.endRow();
    const out = this.buf.slice(0, this.len);
    out.sort();
    return out;
  }

  private wantChars(): boolean {
    return this.header === null || this.field === this.tsCol;
  }

  private addChar(ch: string) {
    this.rowHasContent = true;
    if (this.wantChars()) this.cur += ch;
  }

  private addCharCode(chunk: string, i: number, _c: number) {
    this.rowHasContent = true;
    if (this.wantChars()) this.cur += chunk[i];
  }

  private endField() {
    this.rowHasContent = true;
    if (this.header === null) this.headerCur.push(this.cur.trim());
    else if (this.field === this.tsCol) this.record(this.cur);
    this.cur = '';
    this.field++;
  }

  private endRow() {
    if (this.header === null) {
      this.headerCur.push(this.cur.trim());
      this.header = this.headerCur.map((h, idx) => (idx === 0 ? h.replace(/^﻿/, '') : h));
      this.tsCol = this.header.indexOf('timestamp');
    } else if (this.field === this.tsCol) {
      this.record(this.cur);
    }
    this.cur = '';
    this.field = 0;
    this.rowHasContent = false;
  }

  private record(s: string) {
    const t = parseTs(s);
    if (Number.isNaN(t)) return;
    if (this.len === this.buf.length) {
      const next = new Float64Array(this.buf.length * 2);
      next.set(this.buf);
      this.buf = next;
    }
    this.buf[this.len++] = t;
  }
}

/** Convenience for tests and small inputs. */
export function scanHttpTimestamps(text: string): Float64Array {
  const s = new HttpTimestampScanner();
  s.push(text);
  return s.finish();
}
