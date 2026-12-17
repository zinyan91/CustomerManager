import { useRef, useState } from 'react';
import { fetchTeams } from '../lib/api/teamApi';
import { fetchReconciliations, saveReconciliations, type ReconciliationReport } from '../lib/api/kpiReconciliationApi';
import { notifyReportSaved } from '../lib/reports/reportRefresh';
import { reportErrorMessage } from '../lib/reports/errorMessage';

type Draft = {
  owner: string;
  team: { Id: string; Name: string };
  reports: ReconciliationReport[];
  existing: string[];
};

export function useAiKpiImport(userId: string | null, allowed: boolean) {
  const [pending, setPending] = useState<Draft>();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const revision = useRef(0);
  const locked = useRef(false);
  const owner = useRef(userId);
  owner.current = allowed ? userId : null;
  const draft = pending && pending.owner === owner.current ? pending : undefined;

  function reset() {
    revision.current++;
    setPending(undefined);
    setSaved(false);
    setError('');
  }

  async function prepare(reports: ReconciliationReport[]) {
    if (!userId || !allowed) throw new Error('Bạn không có quyền nạp báo cáo KPI.');
    if (locked.current) throw new Error('Đang lưu báo cáo KPI.');
    reset();
    const started = revision.current;
    const teams = (await fetchTeams()).filter(team => team.IsActive);
    if (teams.length !== 1) throw new Error('Hãy chọn team và nhập tệp tại Team & KPI.');
    const team = teams[0];
    const stored = await fetchReconciliations(team.Id);
    if (started !== revision.current || userId !== owner.current) return;
    const existing = stored.filter(item => reports.some(r => r.month === item.month)).map(item => item.month);
    setPending({ owner: userId, team, reports, existing });
  }

  async function save() {
    if (!draft || saved || locked.current) return;
    locked.current = true;
    const started = revision.current;
    setSaving(true);
    setError('');
    try {
      await saveReconciliations(draft.team.Id, draft.reports);
      const period = draft.reports.map(item => item.month).sort().at(-1)!;
      notifyReportSaved({ kind: 'kpi', teamId: draft.team.Id, period });
      if (started === revision.current) setSaved(true);
    } catch (cause) {
      if (started === revision.current) setError(reportErrorMessage(cause));
    } finally {
      locked.current = false;
      setSaving(false);
    }
  }

  return { draft, prepare, reset, save, saved, saving, error };
}
