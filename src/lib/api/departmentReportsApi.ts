import { supabase } from '../supabase';
import type { DepartmentDebtImport } from '../../types/businessResult';
import { allPages } from './paging';
import { assertDebtReportRows } from '../debtReport/validate';
import type { DebtReport } from '../../types/debtReport';

export async function fetchLatestDepartmentImport(): Promise<DepartmentDebtImport | null> {
  const { data, error } = await supabase.from('KqkdDepartmentDebt').select('Period, Rows')
    .order('Period', { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  if (!Array.isArray(data.Rows) || !data.Rows.every(row => row && typeof row.customerCode === 'string'
    && typeof row.officerCode === 'string' && Number.isFinite(row.totalDebt)
    && (row.loanType === undefined || typeof row.loanType === 'string')
    && Number.isInteger(row.group) && row.group >= 0 && row.group <= 5)) {
    throw new Error('Dữ liệu dư nợ phòng không hợp lệ.');
  }
  return { day: data.Period, rows: data.Rows };
}

export async function fetchCustomerManagers() {
  const customers = await allPages<{ CifKh: string | null; ManagerCif: string | null; OfficerCode: string | null }>(
    (from, to) => supabase.from('Customers').select('CifKh, ManagerCif, OfficerCode').order('Id').range(from, to),
  );
  return customers.map(row => ({ customerCode: row.CifKh ?? '', officerCode: row.ManagerCif?.trim() || row.OfficerCode || '' }));
}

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
