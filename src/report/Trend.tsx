import { monthsBefore } from '../lib/time';
import type { PeriodColumn, PeriodTableResult } from '../metrics/periodTable';
import type { TrendResult } from '../metrics/trend';
import { int, monthYear, num, pct, pts, signedPct } from './format';
import { Bar, Legend, NotEnough, Section } from './parts';

type Pair = {
  label: string;
  prior: number | null;
  recent: number | null;
  fmt: (x: number | null) => string;
  /** Whether a higher value is the better outcome. */
  higherIsBetter: boolean | null;
};

function verdict(p: Pair): string {
  if (p.prior == null || p.recent == null || p.higherIsBetter == null || p.prior === p.recent) return '';
  return (p.recent > p.prior) === p.higherIsBetter ? 'better' : 'worse';
}

function PairChart({ p }: { p: Pair }) {
  const max = Math.max(p.prior ?? 0, p.recent ?? 0) * 1.1;
  const v = verdict(p);
  return (
    <div className="pair">
      <div className="pair-head">
        <span className="pair-label">{p.label}</span>
        {v && <span className={`verdict ${v}`}>{v === 'better' ? '▲ better' : '▼ worse'}</span>}
      </div>
      <div className="bar-row">
        <Bar value={p.prior} max={max} tone="muted" tip={`Prior 12 months: ${p.fmt(p.prior)}`} />
        <span className="bar-value">{p.fmt(p.prior)}</span>
      </div>
      <div className="bar-row">
        <Bar value={p.recent} max={max} tip={`Latest 12 months: ${p.fmt(p.recent)}`} />
        <span className="bar-value strong">{p.fmt(p.recent)}</span>
      </div>
    </div>
  );
}

const ROWS: { label: string; cell: (c: PeriodColumn) => string }[] = [
  { label: 'Matches', cell: (c) => int(c.matches) },
  { label: 'Replied', cell: (c) => pct(c.replyRate) },
  { label: 'They messaged first', cell: (c) => pct(c.herFirstRate) },
  { label: '10+ messages', cell: (c) => pct(c.tenPlusRate) },
  { label: 'Median messages', cell: (c) => num(c.medianMsgs, 1) },
  { label: 'Got a number', cell: (c) => pct(c.numberRate) },
];

export function Trend({ t, table, asOf, tz }: { t: TrendResult | null; table: PeriodTableResult | null; asOf: Date; tz: string }) {
  const recentStart = monthsBefore(asOf, 12);
  const priorStart = monthsBefore(asOf, 24);
  const recentSpan = `${monthYear(recentStart, tz)} – ${monthYear(asOf, tz)}`;
  const priorSpan = `${monthYear(priorStart, tz)} – ${monthYear(recentStart, tz)}`;

  const pairs: Pair[] = t
    ? [
        { label: 'Matches', prior: t.priorMatches, recent: t.recentMatches, fmt: int, higherIsBetter: true },
        { label: 'Likes sent', prior: t.priorLikes, recent: t.recentLikes, fmt: int, higherIsBetter: null },
        { label: 'Matches that ended in a number', prior: t.priorRate, recent: t.recentRate, fmt: (x) => pct(x, 1), higherIsBetter: true },
        { label: 'Likes per number', prior: t.priorLPN, recent: t.recentLPN, fmt: (x) => num(x, 0), higherIsBetter: false },
      ]
    : [];

  return (
    <Section id="trend" kicker="02 · Year over year" title="Latest 12 months vs the 12 before">
      {t ? (
        <>
          <p className="lede">
            Matches that ended in a number went from <strong>{pct(t.priorRate, 1)}</strong> to{' '}
            <strong>{pct(t.recentRate, 1)}</strong> ({pts(t.recentRate, t.priorRate)}, {signedPct(t.rel)} relative), on{' '}
            {int(t.priorMatches)} and {int(t.recentMatches)} matches.
          </p>
          <Legend
            items={[
              { tone: 'muted', label: `Prior 12 months · ${priorSpan}` },
              { tone: 'accent', label: `Latest 12 months · ${recentSpan}` },
            ]}
          />
          <div className="pairs">
            {pairs.map((p) => (
              <PairChart key={p.label} p={p} />
            ))}
          </div>
        </>
      ) : (
        <NotEnough>
          This comparison needs at least 15 months of history and enough matches in both 12-month windows.
        </NotEnough>
      )}

      {table && (
        <>
          <h3>Per match, before and during the latest 12 months</h3>
          <p className="chart-caption">“Before” is everything earlier than {monthYear(recentStart, tz)}, not just the prior 12 months.</p>
          <table className="data">
            <thead>
              <tr>
                <th scope="col" />
                <th scope="col" className="num">Before</th>
                <th scope="col" className="num">Latest 12 months</th>
                <th scope="col" className="num">All time</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r) => (
                <tr key={r.label}>
                  <th scope="row">{r.label}</th>
                  <td className="num">{r.cell(table.earlier)}</td>
                  <td className="num strong">{r.cell(table.latest)}</td>
                  <td className="num">{r.cell(table.all)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </Section>
  );
}
