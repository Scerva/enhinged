import type { FunnelResult } from '../metrics/funnel';
import { MIN_N } from '../config';
import { int, num, pct } from './format';
import { Bar, NotEnough, Section, Stat } from './parts';

type Stage = { label: string; count: number; step: number | null; stepLabel: string };

export function stages(f: FunnelResult): Stage[] {
  const out: Stage[] = [];
  // No skips in the export means "seen" is just likes; leave that stage out rather than print 100%.
  if (f.skips > 0) out.push({ label: 'Profiles seen', count: f.seen, step: null, stepLabel: '' });
  out.push({ label: 'Likes sent', count: f.likes, step: f.skips > 0 ? f.likeRate : null, stepLabel: 'liked' });
  out.push({ label: 'Matches', count: f.matches, step: f.likes ? f.matches / f.likes : null, stepLabel: 'of likes' });
  out.push({ label: 'Got a reply', count: f.replied, step: f.replyRate, stepLabel: 'of matches' });
  out.push({ label: 'Ended in a number', count: f.numbers, step: f.numberRateOfReplied, stepLabel: 'of replies' });
  if (f.numbers) {
    out.push({ label: 'You gave yours', count: f.gave, step: f.gave / f.numbers, stepLabel: 'of numbers' });
    out.push({ label: 'They gave theirs', count: f.got, step: f.got / f.numbers, stepLabel: 'of numbers' });
  }
  return out;
}

export function Funnel({ f }: { f: FunnelResult | null }) {
  if (!f) {
    return (
      <Section id="funnel" title="From like to number">
        <NotEnough>Not enough matches yet (needs {MIN_N}).</NotEnough>
      </Section>
    );
  }
  const rows = stages(f);
  return (
    <Section id="funnel" title="From like to number">
      <div className="stats">
        <Stat label="Likes per number" value={num(f.likesPerNumber, 0)} />
        <Stat label="Matches per 100 likes" value={num(f.matchesPer100Likes, 1)} />
        <Stat label="Matches that ended in a number" value={pct(f.numberRate)} />
      </div>
      <table className="funnel">
        <thead>
          <tr>
            <th scope="col">Stage</th>
            <th scope="col" className="num">Count</th>
            <th scope="col" className="bar-col" />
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
