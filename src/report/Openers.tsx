import type { OpenersResult } from '../metrics/openers';
import { int, pct } from './format';
import { Bar, Legend, NotEnough, Section, Stat } from './parts';

export function Openers({ o }: { o: OpenersResult | null }) {
  if (!o) {
    return (
      <Section id="openers" kicker="03 · First messages" title="Your openers">
        <NotEnough>You opened too few conversations to rate your openers.</NotEnough>
      </Section>
    );
  }
  const max = Math.max(o.replyRate, ...o.buckets.map((b) => b.rate ?? 0)) * 1.1 || 1;
  return (
    <Section id="openers" kicker="03 · First messages" title="Your openers">
      <div className="stats">
        <Stat label="Conversations you opened" value={int(o.n)} />
        <Stat label="Got a reply" value={pct(o.replyRate)} note={`${int(o.replied)} of ${int(o.n)}`} />
        <Stat label="Median opener length" value={`${int(o.medianLen)} chars`} />
      </div>

      <h3>Reply rate by opener length</h3>
      <Legend
        items={[
          { tone: 'accent', label: 'Reply rate in this length band' },
          { tone: 'marker', label: `Your overall reply rate (${pct(o.replyRate)})` },
        ]}
      />
      <table className="data bars">
        <tbody>
          {o.buckets.map((b) => (
            <tr key={b.label}>
              <th scope="row">{b.label}</th>
              <td className="bar-col">
                <div className="bar-row">
                  <Bar
                    value={b.n < 15 ? null : b.rate}
                    max={max}
                    marker={o.replyRate}
                    tip={`${b.label}: ${b.hits} of ${b.n} replied (${pct(b.rate, 1)})`}
                  />
                  <span className="bar-value">{b.n < 15 ? (b.n ? 'too few' : 'none') : pct(b.rate)}</span>
                </div>
              </td>
              <td className="num muted">{int(b.n)} sent</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>Openers you reuse</h3>
      {o.stock.length === 0 ? (
        <p className="chart-caption">You didn’t send any opener three or more times.</p>
      ) : (
        <>
          <p className="chart-caption">Any opener sent three or more times, ignoring capitals and spacing.</p>
          <table className="data">
            <thead>
              <tr>
                <th scope="col">Opener</th>
                <th scope="col" className="num">Sent</th>
                <th scope="col" className="num">Replies</th>
                <th scope="col" className="num">Reply rate</th>
              </tr>
            </thead>
            <tbody>
              {o.stock.map((s) => {
                const worst = o.worstStock?.text === s.text;
                return (
                  <tr key={s.text} className={worst ? 'flag' : undefined}>
                    <th scope="row" className="opener">
                      “{s.text}”{worst && <span className="tag">weakest</span>}
                    </th>
                    <td className="num">{int(s.uses)}</td>
                    <td className="num">{int(s.replies)}</td>
                    <td className="num">{pct(s.rate)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {o.worstStock && (
            <p className="callout">
              “{o.worstStock.text}” got a reply {pct(o.worstStock.rate)} of the time across {o.worstStock.uses} uses, against{' '}
              {pct(o.replyRate)} for your openers overall.
            </p>
          )}
        </>
      )}
    </Section>
  );
}
