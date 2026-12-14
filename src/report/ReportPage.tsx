import type { Results } from '../metrics';
import { longDate } from './format';
import { Funnel } from './Funnel';
import { Openers } from './Openers';
import { Readout, Standouts } from './Readout';
import { Trend } from './Trend';

/** What the page needs from a parsed export. */
export type Report = { results: Results; tz: string; asOf: Date; firstEvent: Date; firstName: string | null };

export function ReportPage({ report, onReset }: { report: Report; onReset: () => void }) {
  const { results: r, tz, asOf, firstEvent, firstName } = report;
  return (
    <main className="report">
      <header className="masthead">
        <p className="kicker">Performance Review{firstName ? ` · ${firstName}` : ''}</p>
        <h1>Your Hinge, by the numbers</h1>
        <p className="period">
          {longDate(firstEvent, tz)} to {longDate(asOf, tz)} · times in {tz}
        </p>
        <button className="link" onClick={onReset}>
          Load a different export
        </button>
      </header>
      <Standouts results={r} asOf={asOf} />
      <Funnel f={r.funnel} />
      <Trend t={r.trend} table={r.periodTable} asOf={asOf} tz={tz} />
      <Openers o={r.openers} />
      <Readout results={r} asOf={asOf} />
      <footer className="foot">Computed in your browser. Your export was not uploaded anywhere.</footer>
    </main>
  );
}
