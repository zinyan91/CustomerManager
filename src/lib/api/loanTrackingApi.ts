import { supabase } from '../supabase';
import type { LoanTrackingPeriod, LoanTrackingRow } from '../../types/loanTracking';
import { allPages } from './paging';
import { attachKunn, type KunnLink } from '../loanTracking/attachKunn';
import { assertLoanTrackingRows } from '../loanTracking/validate';

const table = () => supabase.from('LoanTrackingReports');

export async function fetchLoanTrackingPeriods(): Promise<LoanTrackingPeriod[]> {
  const periods: LoanTrackingPeriod[] = [];
  const pageSize = 500;
  for (let start = 0; ; start += pageSize) {
    const { data, error } = await table().select('Period, RowCount, UploadedAt')
      .order('Period', { ascending: false }).range(start, start + pageSize - 1);
    if (error) throw new Error(error.message);
    periods.push(...data.map(row => ({
      period: row.Period as string, rowCount: row.RowCount as number, uploadedAt: row.UploadedAt as string,
    })));
    if (data.length < pageSize) return periods;
  }
}

export async function fetchLoanTrackingRows(period: string): Promise<LoanTrackingRow[]> {
  const { data, error } = await table().select('Rows').eq('Period', period).single();
  if (error) throw new Error(error.message);
  return assertLoanTrackingRows(data?.Rows, period);
}

export async function fetchLoanTrackingRowsWithKunn(period: string): Promise<LoanTrackingRow[]> {
  const [rows, links] = await Promise.all([
    fetchLoanTrackingRows(period),
    allPages<KunnLink>((from, to) => supabase.from('LoanTrackingKunnLinks')
      .select('Period, UnitCode, Account, CustomerCode, kunn:LoanContracts(Id, CustomerId, ContractNumber, customer:Customers(CifKh))')
      .lte('Period', period).order('Period').order('UnitCode').order('Account').range(from, to)),
  ]);
  return attachKunn(rows, links, period);
}

export async function fetchLoanTrackingUploadStamp(period: string): Promise<string | null> {
  const { data, error } = await table().select('UploadedAt').eq('Period', period).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.UploadedAt ?? null;
}

export async function saveLoanTrackingReport(period: string, fileName: string, rows: LoanTrackingRow[], previousUpload: string | null) {
  const values = { FileName: fileName, Rows: rows };
  const { data, error } = previousUpload
    ? await table().update(values).eq('Period', period).eq('UploadedAt', previousUpload).select('Period').maybeSingle()
    : await table().insert({ Period: period, ...values }).select('Period').single();
  if (error?.code === '23505') throw new Error('Ngày nạp đã có báo cáo. Hãy gửi lại tệp để xem bản mới nhất trước khi thay thế.');
  if (error) throw new Error(error.message);
  if (!data) throw new Error('Báo cáo đã thay đổi. Hãy gửi lại tệp trước khi thay thế.');
}
