import { supabase } from '../supabase';
import type { LoanTrackingPeriod, LoanTrackingRow } from '../../types/loanTracking';

const table = () => supabase.from('LoanTrackingReports');

export async function fetchLoanTrackingPeriods(): Promise<LoanTrackingPeriod[]> {
  const periods: LoanTrackingPeriod[] = [];
  const pageSize = 500;
  for (let start = 0; ; start += pageSize) {
    const { data, error } = await table().select('Period, RowCount')
      .order('Period', { ascending: false }).range(start, start + pageSize - 1);
    if (error) throw new Error(error.message);
    periods.push(...data.map(row => ({ period: row.Period as string, rowCount: row.RowCount as number })));
    if (data.length < pageSize) return periods;
  }
}

export async function fetchLoanTrackingRows(period: string): Promise<LoanTrackingRow[]> {
  const { data, error } = await table().select('Rows').eq('Period', period).single();
  if (error) throw new Error(error.message);
  return data.Rows as LoanTrackingRow[];
}

export async function saveLoanTrackingReport(period: string, fileName: string, rows: LoanTrackingRow[], replace: boolean) {
  const values = { FileName: fileName, Rows: rows };
  const { data, error } = replace
    ? await table().update(values).eq('Period', period).select('Period').maybeSingle()
    : await table().insert({ Period: period, ...values }).select('Period').single();
  if (error?.code === '23505') throw new Error('Ngày chốt đã có báo cáo. Làm mới danh sách trước khi nạp lại.');
  if (error) throw new Error(error.message);
  if (!data) throw new Error('Không tìm thấy kỳ báo cáo để cập nhật.');
}
