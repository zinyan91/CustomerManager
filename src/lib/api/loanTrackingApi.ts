import { supabase } from '../supabase';
import type { LoanTrackingPeriod, LoanTrackingRow } from '../../types/loanTracking';
import { allPages } from './paging';
import { normalizeCif } from '../loanTracking/management';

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
  return data.Rows as LoanTrackingRow[];
}

type KunnLink = {
  UnitCode: string;
  Account: string;
  CustomerCode: string;
  kunn: { Id: number; CustomerId: number; ContractNumber: string; customer: { CifKh: string } | null } | null;
};

export async function fetchLoanTrackingRowsWithKunn(period: string): Promise<LoanTrackingRow[]> {
  const [rows, links] = await Promise.all([
    fetchLoanTrackingRows(period),
    allPages<KunnLink>((from, to) => supabase.from('LoanTrackingKunnLinks')
      .select('UnitCode, Account, CustomerCode, kunn:LoanContracts(Id, CustomerId, ContractNumber, customer:Customers(CifKh))')
      .eq('Period', period).order('UnitCode').order('Account').range(from, to)),
  ]);
  const byAccount = new Map<string, KunnLink | null>();
  for (const link of links) {
    const key = JSON.stringify([link.UnitCode, normalizeCif(link.Account)]);
    byAccount.set(key, byAccount.has(key) ? null : link);
  }
  return rows.map(row => {
    const link = byAccount.get(JSON.stringify([row.unitCode, normalizeCif(row.account)]));
    const kunn = link?.kunn;
    const cif = normalizeCif(row.customerCode);
    if (!link || !kunn?.customer || normalizeCif(link.CustomerCode) !== cif || normalizeCif(kunn.customer.CifKh) !== cif) return row;
    return { ...row, kunn: { id: kunn.Id, customerId: kunn.CustomerId, number: kunn.ContractNumber } };
  });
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
