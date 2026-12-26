import { indexDebtAssets } from '../lib/debtReport/debtAssets';
import { buildActivePortfolioData } from '../lib/customerPortfolioExport';
import type { AlertSnapshot } from '../lib/reports/alertData';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DebtReport, DebtTransitionKind } from '../types/debtReport';
import {
  CHANGED_KINDS, compareDebtReports, DEBT_ROW_FILTER_LABELS, filterDebtRows, periodLabel, summarizeTransitions,
  WORSE_KINDS, type DebtRowFilter,
} from '../lib/debtReport/transitions';
import { buildDebtReportTable, buildTransitionTable } from '../lib/debtReport/tables';
import {
  buildGroupedDebtTable, buildGroupedSummaryTable, filterGroupedDebt, GROUPED_DEBT_FILTER_LABELS, listGroupedDebt,
  summarizeGroupedDebt, type GroupedDebtFilter,
} from '../lib/debtReport/groupedDebt';
import { buildGroupSharesTable, debtGroupShares } from '../lib/debtReport/groupShares';
import { buildDebtReportPrintHtml, buildDebtReportWorkbook, type DebtExportSection } from '../lib/debtReport/exportFiles';
import { deleteDebtReportAPI, fetchDebtReportsAPI, saveDebtReportAPI, type StoredDebtReport } from '../lib/api/debtReportApi';
import { fetchCustomerNamesByCifAPI } from '../lib/api/customerNameApi';
import { applyCustomerNames } from '../lib/customerNames';
import { MIME_XLSX } from '../lib/xlsxWriter';
import { downloadBytes } from '../lib/xlsExport';
import { printHtmlDoc } from '../lib/printHtmlDoc';
import { fmtNumber } from '../lib/utils';
import { reportErrorMessage } from '../lib/reports/errorMessage';

export type TransitionFilter = 'changed' | DebtTransitionKind;

const formatNumber = (n: number) => fmtNumber(n, '');

/** Các kỳ đã lưu, cũ trước mới sau; nạp lại cùng kỳ thì thay bản cũ. */
function mergeReports(current: StoredDebtReport[], incoming: StoredDebtReport[]): StoredDebtReport[] {
  const map = new Map(current.map(r => [r.period, r]));
  for (const r of incoming) map.set(r.period, r);
  return [...map.values()].sort((a, b) => a.period.localeCompare(b.period));
}

/** Chọn kỳ mới nhất và kỳ ngay trước nó để so sánh. */
function latestPair(list: DebtReport[]): [string | null, string | null] {
  const n = list.length;
  return [list[n - 1]?.period ?? null, n > 1 ? list[n - 2].period : null];
}

/**
 * Báo cáo nợ nạp từ file Excel của ngân hàng, lưu trên CSDL ("DebtGroupReports", mỗi tháng một dòng).
 * Chỉ tải khi tab Báo cáo nợ mở lần đầu (gọi load).
 */
export function useDebtReport(source?: { snapshot: AlertSnapshot | null; loading: boolean; error: string | null }) {
  const snapshot = source?.loading ? null : source?.snapshot;
  const assets = useMemo(() => indexDebtAssets(snapshot
    ? buildActivePortfolioData({ ...snapshot, todayStr: snapshot.today })
    : []), [snapshot]);
  const [reports, setReports] = useState<StoredDebtReport[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [period, setPeriod] = useState<string | null>(null);
  const [comparePeriod, setComparePeriod] = useState<string | null>(null);
  const [filter, setFilter] = useState<DebtRowFilter>('all');
  const [query, setQuery] = useState('');
  const [transitionFilter, setTransitionFilter] = useState<TransitionFilter>('changed');
  const [groupedFilter, setGroupedFilter] = useState<GroupedDebtFilter>('all');
  const [importing, setImporting] = useState(false);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [customerNames, setCustomerNames] = useState<Map<string, string>>(() => new Map());
  const reqSeqRef = useRef(0);
  const reportsRef = useRef<StoredDebtReport[]>([]);
  const customerNamesRef = useRef<Map<string, string>>(new Map());

  useEffect(() => () => {
    reqSeqRef.current++;
  }, []);

  const load = useCallback(async () => {
    const seq = ++reqSeqRef.current;
    setLoading(true);
    setLoadError(null);
    try {
      const [list, names] = await Promise.all([
        fetchDebtReportsAPI(),
        fetchCustomerNamesByCifAPI().catch(() => new Map<string, string>()),
      ]);
      if (seq !== reqSeqRef.current) return;
      customerNamesRef.current = names;
      setCustomerNames(names);
      reportsRef.current = list;
      setReports(list);
      const [latest, before] = latestPair(list);
      setPeriod(latest);
      setComparePeriod(before);
    } catch (err) {
      if (seq !== reqSeqRef.current) return;
      setLoadError(`Không tải được báo cáo nợ đã lưu: ${reportErrorMessage(err)}`);
    } finally {
      if (seq === reqSeqRef.current) {
        setLoaded(true);
        setLoading(false);
      }
    }
  }, []);

  const importFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setImporting(true);
    setImportErrors([]);
    const saved: StoredDebtReport[] = [];
    const errors: string[] = [];
    try {
      const [{ parseDebtReportWorkbook }, names] = await Promise.all([
        import('../lib/debtReport/parseWorkbook'),
        fetchCustomerNamesByCifAPI().catch(() => customerNamesRef.current),
      ]);
      if (names.size > 0) {
        customerNamesRef.current = names;
        setCustomerNames(names);
      }
      for (const file of files) {
        let parsed: DebtReport;
        try {
          const raw = parseDebtReportWorkbook(await file.arrayBuffer(), file.name);
          parsed = { ...raw, rows: applyCustomerNames(raw.rows, names) };
        } catch (err) {
          errors.push(reportErrorMessage(err));
          continue;
        }
        try {
          saved.push(await saveDebtReportAPI(parsed));
        } catch (err) {
          errors.push(`Không lưu được kỳ ${periodLabel(parsed.period)} (${file.name}): ${reportErrorMessage(err)}`);
        }
      }
    } catch (err) {
      errors.push(`Không tải được bộ đọc Excel: ${reportErrorMessage(err)}`);
    } finally {
      setImporting(false);
    }
    setImportErrors(errors);
    if (saved.length === 0) return;
    reqSeqRef.current++;
    setLoaded(true);
    setLoading(false);
    const merged = mergeReports(reportsRef.current, saved);
    reportsRef.current = merged;
    setReports(merged);
    const [latest, before] = latestPair(merged);
    setPeriod(latest);
    setComparePeriod(before);
  };

  const removeReport = async (target: string) => {
    setActionError(null);
    setRemoving(target);
    try {
      await deleteDebtReportAPI(target);
    } catch (err) {
      setActionError(`Không xóa được kỳ ${periodLabel(target)}: ${reportErrorMessage(err)}`);
      return;
    } finally {
      setRemoving(currentRemoving => (currentRemoving === target ? null : currentRemoving));
    }
    reqSeqRef.current++;
    setLoading(false);
    const next = reportsRef.current.filter(r => r.period !== target);
    reportsRef.current = next;
    setReports(next);
    setPeriod(curr => (curr === target ? next[next.length - 1]?.period ?? null : curr));
    setComparePeriod(curr => (curr === target ? null : curr));
  };

  const resolvedReports = useMemo(
    () => reports.map(r => ({ ...r, rows: applyCustomerNames(r.rows, customerNames) })),
    [reports, customerNames],
  );
  const current = resolvedReports.find(r => r.period === period) ?? null;
  const previous = comparePeriod && comparePeriod !== period ? resolvedReports.find(r => r.period === comparePeriod) ?? null : null;

  const rows = useMemo(() => (current ? filterDebtRows(current.rows, filter, query) : []), [current, filter, query]);
  const table = useMemo(() => buildDebtReportTable(rows), [rows]);

  const transitions = useMemo(() => (current && previous ? compareDebtReports(previous, current) : null), [current, previous]);
  const changed = useMemo(() => transitions?.filter(t => CHANGED_KINDS.includes(t.kind)) ?? [], [transitions]);
  const summary = useMemo(() => (transitions ? summarizeTransitions(transitions) : null), [transitions]);
  const groupedList = useMemo(() => (current ? listGroupedDebt(current, previous) : []), [current, previous]);
  const prevLabel = previous ? periodLabel(previous.period) : null;

  const transitionTable = useMemo(() => {
    if (!transitions || !current || !prevLabel) return null;
    const shown = transitionFilter === 'changed'
      ? changed
      : transitionFilter === 'worse'
        ? transitions.filter(t => WORSE_KINDS.includes(t.kind))
        : transitions.filter(t => t.kind === transitionFilter);
    return buildTransitionTable(shown, prevLabel, periodLabel(current.period), assets);
  }, [transitions, changed, transitionFilter, current, prevLabel, assets]);

  const groupShares = useMemo(() => (current ? debtGroupShares(current.rows) : null), [current]);
  const groupedSummary = useMemo(() => (current ? summarizeGroupedDebt(groupedList) : null), [groupedList, current]);
  const groupedSummaryTable = useMemo(
    () => (groupedSummary ? buildGroupedSummaryTable(groupedSummary, previous !== null) : null),
    [groupedSummary, previous],
  );
  const groupedTable = useMemo(
    () => buildGroupedDebtTable(filterGroupedDebt(groupedList, groupedFilter), prevLabel, assets),
    [groupedList, groupedFilter, prevLabel, assets],
  );

  const sections = (): DebtExportSection[] => {
    if (!current) return [];
    const label = periodLabel(current.period);
    const filterNote = filter === 'all' ? '' : ` (${DEBT_ROW_FILTER_LABELS[filter]})`;
    const list: DebtExportSection[] = [{
      sheetName: `Bao cao no ${label.replace('/', '-')}`,
      title: `Báo cáo nợ ${label}${filterNote}`,
      table,
    }];
    if (groupShares) {
      list.push({
        sheetName: `Ty le no nhom ${label.replace('/', '-')}`,
        title: `Tỷ lệ nợ nhóm 1–5 ${label}`,
        table: buildGroupSharesTable(groupShares),
      });
    }
    if (groupedSummaryTable) {
      const versus = prevLabel ? ` (so với ${prevLabel})` : '';
      list.push({
        sheetName: `Tong hop no nhom ${label.replace('/', '-')}`,
        title: `Tổng hợp nợ nhóm 2–5 ${label}${versus}`,
        table: groupedSummaryTable,
      });
      const groupedNote = groupedFilter === 'all' ? '' : ` (${GROUPED_DEBT_FILTER_LABELS[groupedFilter]})`;
      list.push({
        sheetName: `KH no nhom ${label.replace('/', '-')}`,
        title: `Khách hàng nợ nhóm 2–5 ${label}${groupedNote}`,
        table: groupedTable,
      });
    }
    if (previous && transitions) {
      const all = buildTransitionTable(transitions, periodLabel(previous.period), label, assets);
      list.push({
        sheetName: `Chuyen nhom ${periodLabel(previous.period).replace('/', '-')}`,
        title: `Tổng hợp khách hàng chuyển nhóm nợ ${periodLabel(previous.period)} – ${label}`,
        table: all,
      });
    }
    return list;
  };

  const exportExcel = () => {
    if (!current) return;
    setActionError(null);
    try {
      const bytes = buildDebtReportWorkbook(sections());
      downloadBytes(bytes, `Bao_cao_no_${current.period.slice(0, 7)}.xlsx`, MIME_XLSX);
    } catch (err) {
      setActionError(reportErrorMessage(err));
    }
  };

  const exportPdf = () => {
    if (!current) return;
    setActionError(null);
    try {
      const ok = printHtmlDoc(buildDebtReportPrintHtml(sections(), formatNumber), `Bao_cao_no_${current.period.slice(0, 7)}`);
      if (!ok) setActionError('Trình duyệt chặn cửa sổ in. Vui lòng thử lại.');
    } catch (err) {
      setActionError(reportErrorMessage(err));
    }
  };

  return {
    reports: resolvedReports, period, setPeriod, comparePeriod, setComparePeriod, current, previous,
    filter, setFilter, query, setQuery, rows, table,
    changedCount: changed.length,
    transitions, summary, transitionFilter, setTransitionFilter, transitionTable,
    assetError: source?.error, assetsLoading: source?.loading,
    groupShares, groupedSummary, groupedSummaryTable, groupedTable, groupedFilter, setGroupedFilter,
    loaded, loading, loadError, load, removing,
    importing, importErrors, importFiles, removeReport, actionError, buildWorkbook: () => buildDebtReportWorkbook(sections()), exportExcel, exportPdf,
  };
}

export type DebtReportController = ReturnType<typeof useDebtReport>;
