/**
 * Set VITE_SAMPLE at build time to the path of a JSON file ({ "path/in/zip.csv": "csv text" }) to offer
 * made-up sample data on the picker. JSON rather than a zip so hosts that refuse archives can serve it.
 */
export const SAMPLE = import.meta.env.VITE_SAMPLE as string | undefined;

export async function loadSample(url: string): Promise<File> {
  const [{ default: JSZip }, files] = await Promise.all([import('jszip'), fetch(url).then((r) => r.json() as Promise<Record<string, string>>)]);
  const zip = new JSZip();
  for (const [path, body] of Object.entries(files)) zip.file(path, body);
  return new File([await zip.generateAsync({ type: 'blob' })], 'sample-export.zip');
}
