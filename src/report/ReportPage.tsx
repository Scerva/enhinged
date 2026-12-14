import type { Report } from '../app/analyze';
import { longDate } from './format';
import { Funnel } from './Funnel';
import { Openers } from './Openers';
import { Trend } from './Trend';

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
      <Funnel f={r.funnel} />
      <Trend t={r.trend} table={r.periodTable} asOf={asOf} tz={tz} />
      <Openers o={r.openers} />
      <footer className="foot">Computed in your browser. Your export was not uploaded anywhere.</footer>
    </main>
  );
}
