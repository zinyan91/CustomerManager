import { fetchReconciliations, saveReconciliations } from '../lib/api/kpiReconciliationApi';
import { useEffect, useState } from 'react';
import { readReconciliation } from '../lib/kpiReconciliation';
import { onReportSaved } from '../lib/reports/reportRefresh';

type Report = Awaited<ReturnType<typeof readReconciliation>>;

export function useKpiReconciliation(teamId: string) {
  const [reports, setReports] = useState<Report[]>([]);
  const [month, setMonth] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState<{ period: string }>();

  useEffect(() => onReportSaved(change => {
    if (change.kind === 'kpi' && change.teamId === teamId) setRefresh({ period: change.period });
  }), [teamId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchReconciliations(teamId).then(items => {
      if (!active) return;
      setReports(items);
      setMonth(items.find(item => item.month === refresh?.period)?.month ?? items[0]?.month ?? '');
    }).catch(cause => {
      if (active) setError(cause instanceof Error ? cause.message : String(cause));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [teamId, refresh]);

  async function load(files: File[]) {
    if (!files.length) return;
    setLoading(true);
    setError('');

    try {
      const next: Report[] = [];
      for (const file of files) {
        const report = await readReconciliation(file);
        if (next.some(item => item.month === report.month)) throw new Error('Trùng kỳ ' + report.month);
        next.push(report);
      }
      next.sort((a,b) => b.month.localeCompare(a.month));
      await saveReconciliations(teamId, next);
      const retained = reports.filter(old => !next.some(item => item.month === old.month));
      setReports([...next, ...retained].sort((a,b) => b.month.localeCompare(a.month)));
      setMonth(next[0].month);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setLoading(false);
    }
  }

  return { load, loading, error, reports, setMonth, report: reports.find(item => item.month === month) };
}
