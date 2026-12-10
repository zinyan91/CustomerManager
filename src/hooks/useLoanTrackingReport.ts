import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchLoanTrackingPeriods, fetchLoanTrackingRowsWithKunn, saveLoanTrackingReport } from '../lib/api/loanTrackingApi';
import { fetchCustomerNamesByCifAPI } from '../lib/api/customerNameApi';
import { applyCustomerNames } from '../lib/customerNames';
import { reportErrorMessage } from '../lib/reports/errorMessage';
import { todayIso } from '../lib/utils';
import type { LoanTrackingPeriod, LoanTrackingRow } from '../types/loanTracking';

export function useLoanTrackingReport() {
  const [periods, setPeriods] = useState<LoanTrackingPeriod[]>([]);
  const [selectedPeriod, selectPeriod] = useState('');
  const [loaded, setLoaded] = useState<{ period: string; rows: LoanTrackingRow[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [rowError, setRowError] = useState('');
  const [importDate, setImportDate] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState('');
  const [message, setMessage] = useState('');
  const [customerNames, setCustomerNames] = useState<Map<string, string>>(() => new Map());
  const [refresh, setRefresh] = useState(0);
  const reload = useCallback(() => setRefresh(value => value + 1), []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    void Promise.all([
      fetchLoanTrackingPeriods(),
      fetchCustomerNamesByCifAPI().catch(() => new Map<string, string>()),
    ]).then(([result, names]) => {
      if (!active) return;
      setCustomerNames(names);
      setPeriods(result);
      selectPeriod(current => result.some(row => row.period === current) ? current : result[0]?.period ?? '');
    }).catch(error => {
      if (active) setLoadError(reportErrorMessage(error));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [refresh]);

  useEffect(() => {
    let active = true;
    setLoaded(null);
    setRowError('');
    if (selectedPeriod) {
      void fetchLoanTrackingRowsWithKunn(selectedPeriod).then(result => {
        if (active) setLoaded({ period: selectedPeriod, rows: result });
      }).catch(error => {
        if (active) setRowError(reportErrorMessage(error));
      });
    }
    return () => { active = false; };
  }, [selectedPeriod, refresh]);

  const importReport = async (replace: boolean) => {
    if (!file || !importDate || importing) return;
    setImportError('');
    setMessage('');
    if (importDate > todayIso()) {
      setImportError('Ngày chốt số liệu không được sau hôm nay.');
      return;
    }
    setImporting(true);
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('File vượt quá 10 MB.');
      const [{ parseLoanTrackingWorkbook }, names] = await Promise.all([
        import('../lib/loanTracking/parseWorkbook'),
        fetchCustomerNamesByCifAPI().catch(() => customerNames),
      ]);
      if (names.size > 0) setCustomerNames(names);
      const parsed = applyCustomerNames(parseLoanTrackingWorkbook(await file.arrayBuffer()), names);
      await saveLoanTrackingReport(importDate, file.name, parsed, replace);
      setMessage(`Đã lưu ${parsed.length.toLocaleString('vi-VN')} khoản vay.`);
      setFile(null);
      selectPeriod(importDate);
      reload();
    } catch (error) {
      setImportError(reportErrorMessage(error));
    } finally {
      setImporting(false);
    }
  };

  const rows = useMemo(
    () => (loaded?.period === selectedPeriod ? applyCustomerNames(loaded.rows, customerNames) : []),
    [loaded, selectedPeriod, customerNames],
  );

  return {
    periods, selectedPeriod, selectPeriod, rows, loading, loadError, rowError, reload,
    importDate, setImportDate, file, setFile, importing, importError, message, importReport,
  };
}
