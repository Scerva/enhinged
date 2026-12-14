import type { ExportErrorCode } from '../parse/loadExport';

export type ErrorCopy = { title: string; body: string; fix: string[] };

const HELP = 'In the Hinge app, open Settings and choose Download My Data. Hinge emails you a link to a .zip, usually within a day or two.';

/** What each failure means to the person, and what to do next. */
export function errorCopy(code: ExportErrorCode | 'unknown', missing: string[] = [], fileName = 'That file'): ErrorCopy {
  switch (code) {
    case 'not-zip':
      return {
        title: "That isn't a zip file",
        body: `${fileName} couldn't be opened as a .zip. The report needs the original zip Hinge sent you, not a single file from inside it.`,
        fix: [
          'Find the file named like export.zip in your Downloads folder.',
          'If your Mac unzipped it into a folder automatically, right-click that folder and choose Compress, then pick the new .zip.',
          'If the download was interrupted, download it again from Hinge’s email.',
        ],
      };
    case 'not-hinge':
      return {
        title: "This doesn't look like a Hinge export",
        body: `${fileName} is a zip, but none of the files Hinge puts in its data export are inside.`,
        fix: ['Check that you picked the zip from Hinge’s “your data is ready” email.', HELP],
      };
    case 'old-format':
      return {
        title: 'This export uses an older Hinge format',
        body: 'It has matches.json instead of the CSV files Hinge exports today, so the report can’t read it.',
        fix: ['Request a fresh export. ' + HELP, 'Then pick the new zip here.'],
      };
    case 'missing-files':
      return {
        title: 'Some required files are missing',
        body: `The zip is a Hinge export, but it doesn't include ${listOf(missing)}. The report can't be built without ${missing.length === 1 ? 'it' : 'them'}.`,
        fix: [
          'If you unzipped and re-zipped the export, make sure every file went back in.',
          'Otherwise request a fresh export. ' + HELP,
        ],
      };
    case 'unknown':
      return {
        title: 'Something went wrong reading the export',
        body: 'The file opened, but reading it failed partway through. This is likely a bug, not something you did.',
        fix: ['Try the same file again.', 'If it keeps failing, download the export again from Hinge’s email.'],
      };
  }
}

export function listOf(items: string[]): string {
  if (items.length <= 1) return items[0] ?? 'some files';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
