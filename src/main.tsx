import '@fontsource-variable/archivo';
import '@fontsource/ibm-plex-mono/400.css';
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Report } from './app/analyze';
import { runInWorker, type AnalyzeError } from './app/runInWorker';
import { Upload } from './app/Upload';
import { ReportPage } from './report/ReportPage';
import './styles.css';

function App() {
  const [report, setReport] = useState<Report | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<AnalyzeError | null>(null);

  const onFile = (f: File) => {
    setError(null);
    setProgress(0);
    runInWorker(f, (done, total) => setProgress(total ? done / total : 0))
      .then((r) => {
        setReport(r);
        window.scrollTo(0, 0);
      })
      .catch((e: AnalyzeError) => setError(e))
      .finally(() => setProgress(null));
  };

  if (report) return <ReportPage report={report} onReset={() => setReport(null)} />;
  return <Upload onFile={onFile} progress={progress} error={error} />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
