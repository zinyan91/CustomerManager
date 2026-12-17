import { supabase } from '../supabase';
import type { readReconciliation } from '../kpiReconciliation';

export type ReconciliationReport = Awaited<ReturnType<typeof readReconciliation>>;

export async function fetchReconciliations(teamId: string) {
  const reports: ReconciliationReport[] = [];
  for (let offset = 0; ; offset += 24) {
    const { data, error } = await supabase.from('kpi_reconciliation_months')
      .select('month,labels,data').eq('team_id', teamId)
      .order('month', { ascending: false }).range(offset, offset + 23);
    if (error) throw new Error(error.message);
    reports.push(...data);
    if (data.length < 24) return reports;
  }
}

export async function saveReconciliations(teamId: string, reports: ReconciliationReport[]) {
  const { error } = await supabase.from('kpi_reconciliation_months')
    .upsert(reports.map(report => ({ ...report, team_id: teamId })), { onConflict: 'team_id,month' });
  if (error) throw new Error(error.message);
}
