import { useState } from 'react';
import { errorReport } from '../utils/errorLog';

/** Replaces the whole app if it cannot draw at all. The draft itself stays in browser storage. */
export default function CrashScreen() {
  const [report, setReport] = useState<string | null>(null);
  return (
    <main className="crash-screen">
      <h1>Something went wrong</h1>
      <p>Your documents are still saved in this browser. Reloading usually fixes this.</p>
      <p>
        <button type="button" onClick={() => window.location.reload()}>Reload</button>{' '}
        <button type="button" onClick={() => setReport(errorReport())}>Show error details</button>
      </p>
      {report && <textarea readOnly rows={12} value={report} aria-label="Error details" />}
    </main>
  );
}
