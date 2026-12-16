import { supabase } from '../supabase';
import type { DisbursementReport } from '../../types/disbursementReport';
import { assertDisbursementRows } from '../disbursementReport/validate';
import { allPages } from './paging';

export interface StoredDisbursementReport extends DisbursementReport {
  uploadedAt: string;
  uploadedBy: string | null;
}

export async function fetchDisbursementReportsAPI(): Promise<StoredDisbursementReport[]> {
  const data = await allPages<{ Period: string; FileName: string; Rows: unknown; UploadedAt: string; UploadedBy: string | null }>(
    (from, to) => supabase
    .from('DisbursementReports')
    .select('Period, FileName, Rows, UploadedAt, UploadedBy')
    .order('Period').range(from, to));
  return data.map(r => ({
    period: r.Period,
    fileName: r.FileName,
    rows: assertDisbursementRows(r.Rows, r.Period),
    uploadedAt: r.UploadedAt,
    uploadedBy: r.UploadedBy,
  }));
}

/** Lưu một kỳ; đã có kỳ đó thì ghi đè. Người nạp và thời điểm do máy chủ ghi. */
export async function saveDisbursementReportAPI(report: DisbursementReport): Promise<StoredDisbursementReport> {
  const { data, error } = await supabase
    .from('DisbursementReports')
    .upsert(
      { Period: report.period, FileName: report.fileName, Rows: report.rows, RowCount: report.rows.length },
      { onConflict: 'Period' },
    )
    .select('UploadedAt, UploadedBy')
    .single();
  if (error) throw new Error(error.message);
  return { ...report, uploadedAt: data.UploadedAt as string, uploadedBy: (data.UploadedBy as string | null) ?? null };
}

/** Xóa một kỳ. RLS chỉ cho người đã nạp hoặc admin; không xóa được thì báo rõ thay vì im lặng. */
export async function deleteDisbursementReportAPI(period: string): Promise<void> {
  const { data, error } = await supabase.from('DisbursementReports').delete().eq('Period', period).select('Period');
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) throw new Error('Chỉ người đã nạp kỳ này hoặc quản trị mới xóa được.');
}
