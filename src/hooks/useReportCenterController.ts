import { useBusinessResultColumnVisibility } from './useBusinessResultColumnVisibility';
import type { TrendRange } from '../lib/businessResult/trends';
import { useEffect, useState } from 'react';
import { dated } from '../lib/businessResult/comparison';
import { fetchKqkdSheetAPI } from '../lib/api/businessResultApi';
import { REPORTS } from '../lib/reports/registry';
import type { DueBucketFilter } from '../lib/reports/dueBucket';
import { exportReport, type CurrentExport, type ExportFormat, type RateOptions } from '../lib/reports/exportReport';
import { todayIso } from '../lib/utils';
import { reportErrorMessage } from '../lib/reports/errorMessage';

const rates: RateOptions = { kind: 'cho_vay_ngan_han', internal: false, name: '', phone: '' };
async function periodsFor(id: string, source?: CurrentExport) {
  if (id === 'trends' || id === 'cards' || id === 'kqkd' || id === 'thu-chi') {
    const record = source?.sheet ? null : await fetchKqkdSheetAPI();
    const sheet = source?.sheet ?? record?.sheet;
    if (!sheet || record?.version === null) throw new Error('Chưa có báo cáo đã lưu.');
    return { source: { ...source, sheet }, dates: id === 'thu-chi'
      ? (sheet.incomeReports ?? []).map(r => r.day) : dated(sheet).map(d => d.date) };
  }
  if (id === 'debt' || id === 'disbursement') {
    const reports = id === 'debt'
      ? await (await import('../lib/api/debtReportApi')).fetchDebtReportsAPI()
      : await (await import('../lib/api/disbursementReportApi')).fetchDisbursementReportsAPI();
    return { source, dates: reports.map(r => r.period) };
  }
  if (id === 'loan-tracking') {
    const { fetchLoanTrackingPeriods } = await import('../lib/api/loanTrackingApi');
    return { source, dates: (await fetchLoanTrackingPeriods()).map(r => r.period) };
  }
  return { source, dates: [] as string[] };
}

export function useReportCenterController(id = 'portfolio', current?: CurrentExport, periods?: string[]) {
  const columnVisibility = useBusinessResultColumnVisibility();
  const [layout, setLayout] = useState(id);
  const visual = ['trends','cards','income-chart'].includes(layout);
  const [trend, setTrend] = useState<TrendRange>(current?.trend ?? 'week');
  const [format, setFormat] = useState<ExportFormat>(visual ? 'png' : 'xlsx');
  function selectLayout(next: string) {
    setLayout(next);
    if (next !== 'kqkd' && next !== 'thu-chi' && format === 'xlsx') setFormat('pdf');
    setError('');
  }
  const [filter, setFilter] = useState<DueBucketFilter>('all');
  const [rate, setRate] = useState(rates);
  const [period, setPeriod] = useState(id === 'rates' ? todayIso() : '');
  const [choices, setChoices] = useState<string[]>([]);
  const [source, setSource] = useState(current);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const datedReport = ['income-chart','trends','cards','kqkd','thu-chi','debt','disbursement','loan-tracking'].includes(id);
  const [loading, setLoading] = useState(datedReport);
  const periodKey = periods?.join(',');
  useEffect(() => {
    if (!datedReport) return;
    let active = true;
    const load = periodKey === undefined ? periodsFor(id === 'income-chart' ? 'thu-chi' : id, current)
      : Promise.resolve({ source: current, dates: periodKey.split(',').filter(Boolean) });
    void load.then(data => {
      if (!active) return;
      const dates = [...new Set(data.dates)].sort().reverse();
      setChoices(dates);
      setSource(data.source);
      setPeriod(previous => dates.includes(previous) ? previous :
        current?.period && dates.includes(current.period) ? current.period : dates[0] ?? '');
      setLoadError(dates.length ? '' : 'Chưa có kỳ báo cáo.');
    }).catch(err => { if (active) setLoadError(reportErrorMessage(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, datedReport, current, periodKey]);

  const exportSelected = async (override?: CurrentExport) => {
    setExporting(true);
    setError('');
    try {
      const context = layout === 'kqkd' ? { ...source, columnVisibility }
        : layout === 'trends' ? { ...source, trend } : override ?? source;
      await exportReport(layout, format, period, filter, rate, context);
      return true;
    } catch (err) {
      console.error('exportSelected error:', err);
      setError(reportErrorMessage(err));
      return false;
    } finally {
      setExporting(false);
    }
  };
  return { layout, selectLayout, visual, trend, setTrend, format, setFormat, filter, setFilter, rate, setRate, period, setPeriod, choices,
    exporting, error: loadError || error, exportSelected, datedReport,
    disabled: loading || exporting || !!loadError || ((datedReport || id === 'rates') && !period),
    hasFilter: REPORTS.some(r => r.id === id && r.supportsDueFilter) };
}
