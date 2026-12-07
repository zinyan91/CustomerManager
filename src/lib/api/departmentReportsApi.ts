import { supabase } from '../supabase';
import { assertDebtReportRows } from '../debtReport/validate';
import type { DebtReport } from '../../types/debtReport';

export async function fetchDepartmentDebtReports(): Promise<Pick<DebtReport, 'period' | 'rows'>[]> {
  const reports: Pick<DebtReport, 'period' | 'rows'>[] = [];
  const pageSize = 100;
  for (let start = 0; ; start += pageSize) {
    const { data, error } = await supabase.rpc('department_debt_reports')
      .select('Period, Rows').order('Period').range(start, start + pageSize - 1);
    if (error) throw new Error(error.message);
    if (!Array.isArray(data)) throw new Error('Máy chủ trả sai định dạng báo cáo nợ của phòng.');
    for (const report of data as { Period: string; Rows: unknown }[]) {
      reports.push({ period: report.Period, rows: assertDebtReportRows(report.Rows, report.Period) });
    }
    if (data.length < pageSize) return reports;
  }
}
