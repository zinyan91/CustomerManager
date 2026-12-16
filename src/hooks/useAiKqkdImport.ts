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

  async function prepare(files: readonly File[], transactions: readonly DisbursementReport[] = []) {
    if (!userId || lock.current) throw new Error('Chưa thể đọc báo cáo lúc này.');
    const started = revision.current;
    const [record, canSave] = await Promise.all([
      fetchKqkdSheetAPI(),
      canEditAll ? true : fetchIsKqkdEditorAPI(userId),
    ]);
    const proposal = await prepareKqkdChatImport(files, record, canEditAll, canSave ? transactions : []);
    if (currentUser.current !== userId || revision.current !== started) return;
    setDraft({ owner: userId, proposal, canSave });
    setSaved(false);
    setError('');
  }

  async function save() {
    if (!current?.canSave || saved || lock.current) return;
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
      notifyReportSaved({ kind: 'kqkd' });
      const latest = reports.at(-1);
      if (latest) notifyReportSaved({ kind: 'disbursement', period: latest.period });
      if (currentUser.current === current.owner && revision.current === started) setSaved(true);
    } catch (cause) {
      if (currentUser.current === current.owner && revision.current === started) setError(cause instanceof Error ? cause.message : 'Không lưu được báo cáo.');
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
