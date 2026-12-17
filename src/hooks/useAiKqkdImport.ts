import { depositImportStats } from '../lib/api/depositReportAccountsApi';
import { reportErrorMessage } from '../lib/reports/errorMessage';
import { useRef, useState } from 'react';
import { fetchIsKqkdEditorAPI, fetchKqkdSheetAPI, saveKqkdSheetAPI } from '../lib/api/businessResultApi';
import { prepareKqkdChatImport } from '../lib/businessResult/chatImport';
import { notifyReportSaved } from '../lib/reports/reportRefresh';
import type { DisbursementReport } from '../types/disbursementReport';
import { fetchCustomerNamesByCifAPI } from '../lib/api/customerNameApi';
import { applyCustomerNames } from '../lib/customerNames';

type Proposal = Awaited<ReturnType<typeof prepareKqkdChatImport>>;

export function useAiKqkdImport(userId: string | null, canEditAll: boolean) {
  const [draft, setDraft] = useState<{ owner: string; proposal: Proposal; canSave: boolean }>();
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const revision = useRef(0);
  const currentUser = useRef(userId);
  currentUser.current = userId;
  const current = draft?.owner === userId ? draft : undefined;

  async function prepare(files: readonly File[], transactions: readonly DisbursementReport[] = [], publish = false) {
    if (!userId || lock.current) throw new Error('Chưa thể đọc báo cáo lúc này.');
    const started = revision.current;
    const [record, canSave] = await Promise.all([
      fetchKqkdSheetAPI(),
      canEditAll ? true : fetchIsKqkdEditorAPI(userId),
    ]);
    const proposal = await prepareKqkdChatImport(files, record, canEditAll, canSave ? transactions : []);
    if (currentUser.current !== userId || revision.current !== started) return;
    const next = { owner: userId, proposal, canSave };
    setDraft(next);
    setSaved(false);
    setError('');
    if (!publish && files.length === 1 && !transactions.length && proposal.deposits[0]?.accounts?.length) {
      if (!canEditAll) return { error: 'Bạn không có quyền cập nhật chi tiết huy động.' };
      const result = await persist(next);
      if (!result || result.error) return result;
      const deposit = proposal.deposits[0];
      const crm = await depositImportStats(deposit.day).catch(reportErrorMessage);
      if (currentUser.current !== userId || revision.current !== started) return;
      return { ...result, deposit, crm };
    }
    if (publish) return canSave ? persist(next) : { error: 'Bạn không có quyền lưu KQKD.' };
  }

  async function save() {
    if (current?.canSave && !saved && !lock.current) await persist(current);
  }

  async function persist(current: NonNullable<typeof draft>) {
    const started = revision.current;
    lock.current = true;
    setSaving(true);
    setError('');
    try {
      const { sheet, version, depositReports, debtReports, disbursements } = current.proposal;
      const names = disbursements.length ? await fetchCustomerNamesByCifAPI() : null;
      if (currentUser.current !== current.owner || revision.current !== started) return;
      const reports = disbursements.map(report => ({
        ...report, rows: names ? applyCustomerNames(report.rows, names) : report.rows,
      }));
      await saveKqkdSheetAPI(sheet, version, depositReports, debtReports, reports);
      notifyReportSaved(depositReports.length ? { kind: 'kqkd', deposits: true } : { kind: 'kqkd' });
      const latest = reports.at(-1);
      if (latest) notifyReportSaved({ kind: 'disbursement', period: latest.period });
      if (currentUser.current === current.owner && revision.current === started) setSaved(true);
      return { periods: current.proposal.periods, transactions: reports };
    } catch (cause) {
      if (currentUser.current === current.owner && revision.current === started) setError(reportErrorMessage(cause));
      return { error: reportErrorMessage(cause) };
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  function reset() {
    revision.current += 1;
    setDraft(undefined);
    setSaved(false);
    setError('');
  }

  return { prepare, save, reset, saving, saved, error, proposal: current?.proposal, canSave: Boolean(current?.canSave) };
}
