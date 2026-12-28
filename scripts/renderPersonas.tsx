/**
 * Renders the ten persona reports into one static HTML page for previewing without npm:
 * `npx tsx --import ./scripts/cssStub.mjs scripts/renderPersonas.tsx [out.html]`, default
 * fixtures/out/personas.html.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderToStaticMarkup } from 'react-dom/server';
import { runMetrics } from '../src/metrics';
import { buildModel } from '../src/model/buildModel';
import { loadExport } from '../src/parse/loadExport';
import { ReportPage } from '../src/report/ReportPage';
import { voiceOf } from '../src/taglines/voice';
import { zipFiles } from './makeFixture';
import { PERSONAS, personaFiles } from './personas';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(process.argv[2] ?? resolve(root, 'fixtures/out/personas.html'));
const font = (p: string) => readFileSync(resolve(root, 'node_modules', p)).toString('base64');

const css = [
  `@font-face{font-family:'Archivo Variable';font-style:normal;font-display:swap;font-weight:100 900;src:url(data:font/woff2;base64,${font('@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2')}) format('woff2-variations');}`,
  `@font-face{font-family:'IBM Plex Mono';font-style:normal;font-display:swap;font-weight:400;src:url(data:font/woff2;base64,${font('@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2')}) format('woff2');}`,
  readFileSync(resolve(root, 'src/app/app.css'), 'utf8'),
  readFileSync(resolve(root, 'src/report/report.css'), 'utf8'),
  `.picker{position:sticky;top:0;z-index:5;background:var(--bg);border-bottom:1px solid var(--line);padding:.75rem 1.5rem}
   .picker ul{list-style:none;margin:0 auto;padding:0;max-width:56rem;display:flex;flex-wrap:wrap;gap:.4rem}
   .picker a{display:block;padding:.3rem .7rem;border-radius:999px;border:1px solid var(--line);color:var(--ink);text-decoration:none;font-size:.9rem}
   .picker a[aria-current=true]{background:var(--accent);border-color:var(--accent);color:#fff}
   .sketch{max-width:56rem;margin:1.5rem auto 0;padding:0 1.5rem;color:var(--muted)}
   .persona[hidden]{display:none}
   .persona .report{padding-top:1.5rem}
   .persona button.link,.persona [aria-labelledby=share-h]{display:none}`,
].join('\n');

const sections: string[] = [];
for (const p of PERSONAS) {
  const raw = await loadExport(await zipFiles(personaFiles(p)));
  const m = buildModel(raw);
  const results = runMetrics(m);
  const html = renderToStaticMarkup(
    <ReportPage report={{ results, tz: m.tz, asOf: m.asOf, firstEvent: m.firstEvent, firstName: m.user.firstName, voice: voiceOf(p.gender ?? 'man', p.orientation ?? 'straight') }} onReset={() => {}} />,
  );
  sections.push(`<div class="persona" id="${p.slug}" hidden><p class="sketch">${p.sketch}</p>${html}</div>`);
  console.log(`${p.slug}: ${m.matches.length} matches`);
}

const nav = PERSONAS.map((p) => `<li><a href="#${p.slug}">${p.name}</a></li>`).join('');
const script = `
function show(){var id=(location.hash||'#${PERSONAS[0].slug}').slice(1);
document.querySelectorAll('.persona').forEach(function(s){s.hidden=s.id!==id});
document.querySelectorAll('.picker a').forEach(function(a){a.setAttribute('aria-current',a.getAttribute('href')==='#'+id)});
window.scrollTo(0,0);}
window.addEventListener('hashchange',show);show();`;

const page = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Hinge Report: ten sample reports</title><meta name="claude:search" content="Ten sample dating-app performance reports built from synthetic exports. Pick a persona at the top to see their funnel, year-over-year trend, openers, combination insights and a one-line tagline for every metric. A clean light or dark report layout with charts and tables."><style>${css}</style></head>
<body><nav class="picker" aria-label="Sample reports"><ul>${nav}</ul></nav>${sections.join('\n')}<script>${script}</script></body></html>`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, page);
console.log(`Wrote ${out} (${(page.length / 1024).toFixed(0)} KB)`);
