import { useRef, useState } from 'react';
import { saveDisbursementReportAPI } from '../lib/api/disbursementReportApi';
import { fetchCustomerNamesByCifAPI } from '../lib/api/customerNameApi';
import { fetchLoanOfficersAPI } from '../lib/api/loanOfficerApi';
import type { OfficerNames } from '../lib/disbursementReport/officers';
import { applyCustomerNames } from '../lib/customerNames';
import { notifyReportSaved } from '../lib/reports/reportRefresh';
import type { DisbursementReport } from '../types/disbursementReport';

export function useAiDisbursementImport(userId: string | null) {
  const [draft, setDraft] = useState<{ owner: string; reports: DisbursementReport[] }>();
  const [saved, setSaved] = useState<string[]>([]);
  const [saving, setSaving] = useState<string>();
  const [error, setError] = useState<{ period: string; message: string }>();
  const [officerNames, setOfficerNames] = useState<OfficerNames>();
  const lock = useRef(false);
  const revision = useRef(0);
  const account = useRef(userId);
  account.current = userId;
  const reports = draft?.owner === userId ? draft.reports : [];

  function prepare(incoming: DisbursementReport[]) {
    if (!userId || lock.current) throw new Error('Chưa thể đọc báo cáo lúc này.');
    const started = ++revision.current;
    setDraft({ owner: userId, reports: incoming });
    setSaved([]);
    setError(undefined);
    setOfficerNames(undefined);
    void fetchLoanOfficersAPI().catch(() => ({})).then(names => {
      if (account.current === userId && revision.current === started) setOfficerNames(names);
    });
  }

  async function save(period: string) {
    const report = reports.find((item) => item.period === period);
    if (!report || lock.current || saved.includes(period)) return;
    const started = revision.current;
    lock.current = true;
    setSaving(period);
    setError(undefined);
    try {
      const names = await fetchCustomerNamesByCifAPI().catch(() => new Map<string, string>());
      if (account.current !== userId) return;
      await saveDisbursementReportAPI({ ...report, rows: applyCustomerNames(report.rows, names) });
      notifyReportSaved({ kind: 'disbursement', period });
      if (account.current === userId && revision.current === started) setSaved((current) => [...current, period]);
    } catch (cause) {
      if (account.current === userId && revision.current === started) {
        setError({ period, message: cause instanceof Error ? cause.message : 'Không lưu được báo cáo.' });
      }
    } finally {
      lock.current = false;
      setSaving(undefined);
    }
  }

  function reset() {
    revision.current += 1;
    setDraft(undefined);
    setSaved([]);
    setError(undefined);
    setOfficerNames(undefined);
  }

  return { prepare, reports, save, reset, saved, saving, error, officerNames };
}
