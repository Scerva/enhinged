import type { Results } from '../metrics';
import { readout, seedOf } from '../taglines';

/** Combination lines: only rendered when at least one rule fires. */
export function Standouts({ results, asOf }: { results: Results; asOf: Date }) {
  const { combos } = readout(results, seedOf(asOf, results));
  if (!combos.length) return null;
  return (
    <section className="section" aria-labelledby="standout-h">
      <h2 id="standout-h">What stands out</h2>
      <ul className="combos">
        {combos.map((c) => (
          <li key={c.id}>{c.text}</li>
        ))}
      </ul>
    </section>
  );
}

/** One line per metric that has enough data. */
export function Readout({ results, asOf }: { results: Results; asOf: Date }) {
  const { rows } = readout(results, seedOf(asOf, results));
  return (
    <section className="section" aria-labelledby="readout-h">
      <h2 id="readout-h">Every metric</h2>
      <dl className="readout">
        {rows.map((row) => (
          <div key={row.id} className="readout-row">
            <dt>
              <span className="readout-label">{row.label}</span>
              <span className="readout-figure">{row.figure}</span>
            </dt>
            <dd>{row.text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
