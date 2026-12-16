import { useEffect, useState } from 'react';
import { fetchKqkdSheetAPI } from '../lib/api/businessResultApi';
import { onReportSaved } from '../lib/reports/reportRefresh';
import type { IncomeReport } from '../types/businessResult';

export function useIncomeReports(userId: string) {
  const [reports, setReports] = useState<IncomeReport[]>();
  const [error,setError] = useState('');
  const [selected, select] = useState('');
  const storage = 'income-hidden:' + userId;
  const [hidden,setHidden] = useState<string[]>(() => {
    try {
      const ids: unknown = JSON.parse(window.localStorage.getItem(storage) ?? '[]');
      return Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });
  const [showAll, setShowAll] = useState(false);
  useEffect(() => {
    let revision = 0;
    async function refresh() {
      const request = ++revision;
      try {
        const {sheet} = await fetchKqkdSheetAPI();
        if (request === revision) {
          setReports(sheet.incomeReports ?? []);
          select('');
          setError('');
        }
      } catch (e) {
        if (request === revision) setError(e instanceof Error ? e.message : String(e));
      }
    }
    void refresh();
    const stop = onReportSaved(change => { if (change.kind === 'kqkd') void refresh(); });
    return () => { revision++; stop(); };
  }, [userId]);
  const key = (r: IncomeReport) => r.day + ':' + r.code;
  const report = reports?.find(r => key(r) === selected) ?? reports?.[0];
  const rows = report?.rows.map((row,i) => {
    const id = i + ':' + row.label;
    return {...row,id,hidden:hidden.includes(id)};
  }) ?? [];
  function update(ids: string[]) {
    setHidden(ids);
    if (!ids.length) setShowAll(false);
    try {
      window.localStorage.setItem(storage,JSON.stringify(ids));
    } catch (cause) {
      console.warn('Không lưu được lựa chọn ẩn dòng trên thiết bị.', cause);
    }
  }
  const toggle = (id:string) => update(hidden.includes(id) ? hidden.filter(x => x !== id) : [...hidden,id]);
  return {reports, report, key, select, error, toggle, showAll, setShowAll,
    count: rows.filter(row => row.hidden).length, rows: rows.filter(row => showAll || !row.hidden)};
}
