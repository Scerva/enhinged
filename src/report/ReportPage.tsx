import type { Results } from '../metrics';
import { longDate } from './format';
import { Funnel } from './Funnel';
import { Openers } from './Openers';
import { Readout, Standouts } from './Readout';
import { Trend } from './Trend';
import type { Voice } from '../taglines/voice';
import { ShareCard } from '../share/ShareCard';
import './report.css';

/** What the page needs from a parsed export. */
export type Report = { results: Results; tz: string; asOf: Date; firstEvent: Date; firstName: string | null; voice: Voice };

export function ReportPage({ report, onReset }: { report: Report; onReset: () => void }) {
  const { results: r, tz, asOf, firstEvent, firstName, voice } = report;
  return (
    <main className="report">
      <header className="masthead">
        <h1>{firstName ? `${firstName}’s Hinge` : 'Your Hinge'}, by the numbers</h1>
        <p className="period">
          {longDate(firstEvent, tz)} to {longDate(asOf, tz)}
        </p>
        <button className="link" onClick={onReset}>
          Load a different export
        </button>
      </header>
      <Standouts results={r} asOf={asOf} voice={voice} />
      <ShareCard report={report} />
      <Funnel f={r.funnel} />
      <Trend t={r.trend} table={r.periodTable} asOf={asOf} tz={tz} />
      <Openers o={r.openers} />
      <Readout results={r} asOf={asOf} voice={voice} />
    </main>
  );
}
