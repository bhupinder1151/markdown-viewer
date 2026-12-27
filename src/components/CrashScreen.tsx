import { useState } from 'react';
import { t } from '../i18n';
import { errorReport } from '../utils/errorLog';

/** Replaces the whole app if it cannot draw at all. The draft itself stays in browser storage. */
export default function CrashScreen() {
  const [report, setReport] = useState<string | null>(null);
  return (
    <main className="crash-screen">
      <h1>{t('crash.title')}</h1>
      <p>{t('crash.text')}</p>
      <p>
        <button className="button button--primary" type="button" onClick={() => window.location.reload()}>{t('crash.reload')}</button>{' '}
        <button className="button" type="button" onClick={() => setReport(errorReport())}>{t('crash.details')}</button>
      </p>
      {report && <textarea readOnly rows={12} value={report} aria-label={t('crash.report')} />}
    </main>
  );
}
