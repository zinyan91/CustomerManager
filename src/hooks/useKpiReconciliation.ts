import { fetchReconciliations, saveReconciliations } from '../lib/api/kpiReconciliationApi';
import { useEffect, useRef, useState } from 'react';
import { readReconciliation } from '../lib/kpiReconciliation';
import { onReportSaved } from '../lib/reports/reportRefresh';

type Report = Awaited<ReturnType<typeof readReconciliation>>;

export function useKpiReconciliation(teamId: string) {
  const [reports, setReports] = useState<Report[]>([]);
  const [month, setMonth] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState<{ teamId: string; period: string }>();
  const reqSeqRef = useRef(0);
  const teamIdRef = useRef(teamId);
  teamIdRef.current = teamId;

  useEffect(() => onReportSaved(change => {
    if (change.kind === 'kpi' && change.teamId === teamId) {
      setRefresh({ teamId, period: change.period });
    }
  }), [teamId]);

  useEffect(() => {
    let cancelled = false;
    const seq = ++reqSeqRef.current;
    const requestedTeamId = teamId;
    const preferredPeriod = refresh?.teamId === teamId ? refresh.period : undefined;
    setLoading(true);
    setError('');
    fetchReconciliations(requestedTeamId).then(items => {
      if (cancelled || seq !== reqSeqRef.current || teamIdRef.current !== requestedTeamId) return;
      setReports(items);
      setMonth(items.find(item => item.month === preferredPeriod)?.month ?? items[0]?.month ?? '');
    }).catch(cause => {
      if (cancelled || seq !== reqSeqRef.current || teamIdRef.current !== requestedTeamId) return;
      setError(cause instanceof Error ? cause.message : String(cause));
    }).finally(() => {
      if (!cancelled && seq === reqSeqRef.current && teamIdRef.current === requestedTeamId) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [teamId, refresh]);

  async function load(files: File[]) {
    if (!files.length) return;
    const seq = ++reqSeqRef.current;
    const requestedTeamId = teamId;
    setLoading(true);
    setError('');

    try {
      const next: Report[] = [];
      for (const file of files) {
        const report = await readReconciliation(file);
        if (next.some(item => item.month === report.month)) throw new Error('Trùng kỳ ' + report.month);
        next.push(report);
      }
      if (seq !== reqSeqRef.current || teamIdRef.current !== requestedTeamId) return;
      next.sort((a, b) => b.month.localeCompare(a.month));
      await saveReconciliations(requestedTeamId, next);
      if (seq !== reqSeqRef.current || teamIdRef.current !== requestedTeamId) return;
      setReports(prev => {
        const retained = prev.filter(old => !next.some(item => item.month === old.month));
        return [...next, ...retained].sort((a, b) => b.month.localeCompare(a.month));
      });
      setMonth(next[0].month);
    } catch (cause) {
      if (seq !== reqSeqRef.current || teamIdRef.current !== requestedTeamId) return;
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      if (seq === reqSeqRef.current && teamIdRef.current === requestedTeamId) setLoading(false);
    }
  }

  return { load, loading, error, reports, setMonth, report: reports.find(item => item.month === month) };
}
