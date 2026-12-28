import type { Results } from '../metrics';
import { readout, seedOf } from '../taglines';
import type { Voice } from '../taglines/voice';
import { Section } from './parts';

/** Combination lines: only rendered when at least one rule fires. */
export function Standouts({ results, asOf, voice }: { results: Results; asOf: Date; voice: Voice }) {
  const { combos } = readout(results, seedOf(asOf, results), voice);
  if (!combos.length) return null;
  return (
    <Section id="standout" title="What stands out">
      <ul className="combos">
        {combos.map((c) => (
          <li key={c.id}>{c.text}</li>
        ))}
      </ul>
    </Section>
  );
}

/** One line per metric that has enough data. */
export function Readout({ results, asOf, voice }: { results: Results; asOf: Date; voice: Voice }) {
  const { rows } = readout(results, seedOf(asOf, results), voice);
  return (
    <Section id="readout" title="Every metric">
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
    </Section>
  );
}
