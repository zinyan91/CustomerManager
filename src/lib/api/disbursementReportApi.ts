import { supabase } from '../supabase';
import type { DisbursementReport } from '../../types/disbursementReport';
import { assertDisbursementRows } from '../disbursementReport/validate';

export interface StoredDisbursementReport extends DisbursementReport {
  uploadedAt: string;
  uploadedBy: string | null;
}

/** Mọi kỳ đã lưu, cũ trước mới sau. Mỗi tháng một dòng nên không chạm giới hạn 1.000 dòng của PostgREST. */
export async function fetchDisbursementReportsAPI(): Promise<StoredDisbursementReport[]> {
  const { data, error } = await supabase
    .from('DisbursementReports')
    .select('Period, FileName, Rows, UploadedAt, UploadedBy')
    .order('Period');
  if (error) throw new Error(error.message);
  return (data ?? []).map(r => ({
    period: r.Period as string,
    fileName: r.FileName as string,
    rows: assertDisbursementRows(r.Rows, r.Period as string),
    uploadedAt: r.UploadedAt as string,
    uploadedBy: (r.UploadedBy as string | null) ?? null,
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
