import { useEffect, useState } from 'react';
import { loadOfficerDirectory } from '../lib/api/reportOfficerDirectory';
import { reportErrorMessage } from '../lib/reports/errorMessage';
import { onReportSaved } from '../lib/reports/reportRefresh';

export function useReportOfficers(cutoff?: string) {
  const [officers, setOfficers] = useState<Awaited<ReturnType<typeof loadOfficerDirectory>>>({
    codes: new Map(), names: {}, primary: new Map(), canonical: new Map(),
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  useEffect(() => onReportSaved(change => {
    if (change.kind !== 'kpi') setRevision(n => n + 1);
  }), []);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    void loadOfficerDirectory(cutoff).then(result => {
      if (active) setOfficers(result);
    }).catch(error => { if (active) setError(reportErrorMessage(error)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [cutoff, revision]);
  return { ...officers, error, loading };
}
