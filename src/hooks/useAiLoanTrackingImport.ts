import { useRef, useState } from 'react';
import type { LoanTrackingImport } from '../types/loanTracking';
import { fetchCustomerNamesByCifAPI } from '../lib/api/customerNameApi';
import { fetchLoanTrackingUploadStamp, saveLoanTrackingReport } from '../lib/api/loanTrackingApi';
import { applyCustomerNames } from '../lib/customerNames';
import { loanTrackingUploadDate } from '../lib/loanTracking/uploadDate';
import { reportErrorMessage } from '../lib/reports/errorMessage';
import { notifyReportSaved } from '../lib/reports/reportRefresh';

type Draft = LoanTrackingImport & { owner: string; period: string; previousUpload: string | null };

export function useAiLoanTrackingImport(userId: string | null, canImport: boolean) {
  const [pending, setPending] = useState<Draft>();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const locked = useRef(false);
  const revision = useRef(0);
  const authorizedUser = useRef<string | null>(null);
  authorizedUser.current = canImport ? userId : null;
  const draft = canImport && pending?.owner === userId ? pending : undefined;

  async function prepare(report: LoanTrackingImport, publish = false, cutoff?: string) {
    if (!userId || !canImport || locked.current) throw new Error('Chưa thể nạp báo cáo khoản vay.');
    const started = revision.current;
    const period = loanTrackingUploadDate();
    const previousUpload = await fetchLoanTrackingUploadStamp(period);
    if (authorizedUser.current !== userId || revision.current !== started) return;
    const rows = cutoff ? report.rows.map(row => ({ ...row, cutoff })) : report.rows;
    const next = { ...report, rows, owner: userId, period, previousUpload };
    setPending(next);
    setSaved(false);
    setError('');
    if (publish) return persist(next);
  }

  async function save() {
    if (draft && !saved && !locked.current) await persist(draft);
  }

  async function persist(draft: Draft) {
    const started = revision.current;
    locked.current = true;
    setSaving(true);
    setError('');
    try {
      const names = await fetchCustomerNamesByCifAPI().catch(() => new Map<string, string>());
      if (authorizedUser.current !== draft.owner || revision.current !== started) return;
      if (draft.period !== loanTrackingUploadDate()) throw new Error('Đã sang ngày mới. Hãy gửi lại tệp để lấy ngày nạp hiện tại.');
      const suffix = draft.filenames.length > 1 ? ` (+${draft.filenames.length - 1} tệp)` : '';
      const filename = draft.filenames[0].slice(0, 255 - suffix.length) + suffix;
      await saveLoanTrackingReport(draft.period, filename, applyCustomerNames(draft.rows, names), draft.previousUpload);
      notifyReportSaved({ kind: 'loan-tracking', period: draft.period });
      if (authorizedUser.current === draft.owner && revision.current === started) setSaved(true);
      return { period: draft.period };
    } catch (cause) {
      if (authorizedUser.current === draft.owner && revision.current === started) setError(reportErrorMessage(cause));
      return { error: reportErrorMessage(cause) };
    } finally {
      locked.current = false;
      setSaving(false);
    }
  }

  function reset() {
    revision.current += 1;
    setPending(undefined);
    setSaved(false);
    setError('');
  }

  return { draft, prepare, save, reset, saving, saved, error };
}
