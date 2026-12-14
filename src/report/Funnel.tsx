import type { FunnelResult } from '../metrics/funnel';
import { int, num, oneIn, pct } from './format';
import { Bar, NotEnough, Section, Stat } from './parts';

type Stage = { label: string; count: number; step: number | null; stepLabel: string };

export function stages(f: FunnelResult): Stage[] {
  const out: Stage[] = [];
  // No skips in the export means "seen" is just likes; leave that stage out rather than print 100%.
  if (f.skips > 0) out.push({ label: 'Profiles seen', count: f.seen, step: null, stepLabel: '' });
  out.push({ label: 'Likes sent', count: f.likes, step: f.skips > 0 ? f.likeRate : null, stepLabel: 'liked' });
  out.push({ label: 'Matches', count: f.matches, step: f.likes ? f.matches / f.likes : null, stepLabel: 'of likes' });
  out.push({ label: 'Got a reply', count: f.replied, step: f.replyRate, stepLabel: 'of matches' });
  out.push({ label: 'Got a number', count: f.numbers, step: f.numberRateOfReplied, stepLabel: 'of replies' });
  return out;
}

export function Funnel({ f }: { f: FunnelResult | null }) {
  if (!f) {
    return (
      <Section id="funnel" kicker="01 · Pipeline" title="From like to number">
        <NotEnough>The export has too few matches to build the funnel.</NotEnough>
      </Section>
    );
  }
  const rows = stages(f);
  return (
    <Section id="funnel" kicker="01 · Pipeline" title="From like to number">
      <div className="stats">
        <Stat label="Likes per number" value={num(f.likesPerNumber, 0)} note={f.likesPerNumber ? 'likes sent for each number you got' : 'no numbers yet'} />
        <Stat label="Matches per 100 likes" value={num(f.matchesPer100Likes, 1)} />
        <Stat label="Got a reply" value={pct(f.replyRate)} note={`${int(f.replied)} of ${int(f.matches)}`} />
        <Stat label="Ended in a number" value={pct(f.numberRate)} note={oneIn(f.numberRate)} />
      </div>
      <p className="chart-caption">Each bar is the share of the stage above that made it to this one.</p>
      <table className="funnel">
        <thead>
          <tr>
            <th scope="col">Stage</th>
            <th scope="col" className="num">Count</th>
            <th scope="col" className="bar-col">Conversion from the stage above</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.label}>
              <th scope="row">{s.label}</th>
              <td className="num">{int(s.count)}</td>
              <td className="bar-col">
                {s.stepLabel && (
                  <div className="bar-row">
                    <Bar value={s.step} max={1} tip={`${s.label}: ${int(s.count)} · ${pct(s.step, 1)} ${s.stepLabel}`} />
                    <span className="bar-value">
                      {s.step == null ? 'too few to rate' : `${pct(s.step, 1)} ${s.stepLabel}`}
                    </span>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
}
