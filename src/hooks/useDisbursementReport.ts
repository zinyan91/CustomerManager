import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { disbursementPeriodLabel } from '../lib/disbursementReport/periodLabel';
import { disbursementExportSections } from '../lib/disbursementReport/exportSections';
import { buildDebtReportPrintHtml, buildDebtReportWorkbook, type DebtExportSection } from '../lib/debtReport/exportFiles';
import {
  buildDisbursementTable, buildOfficerTable, DISBURSEMENT_FILTER_LABELS, disbursementTotals, fillMissingOfficers,
  filterDisbursementRows, NO_OFFICER, summarizeByOfficer, type DisbursementFilter,
} from '../lib/disbursementReport/summary';
import {
  deleteDisbursementReportAPI, fetchDisbursementReportsAPI, type StoredDisbursementReport,
} from '../lib/api/disbursementReportApi';
import { fetchLoanOfficersAPI } from '../lib/api/loanOfficerApi';
import { fetchCustomerNamesByCifAPI } from '../lib/api/customerNameApi';
import { applyCustomerNames } from '../lib/customerNames';
import { officerName, type OfficerNames } from '../lib/disbursementReport/officers';
import { MIME_XLSX } from '../lib/xlsxWriter';
import { downloadBytes } from '../lib/xlsExport';
import { printHtmlDoc } from '../lib/printHtmlDoc';
import { fmtNumber } from '../lib/utils';
import { reportErrorMessage } from '../lib/reports/errorMessage';
import { onReportSaved } from '../lib/reports/reportRefresh';

const formatNumber = (n: number) => fmtNumber(n, '');

const latest = (list: StoredDisbursementReport[]) => list[list.length - 1]?.period ?? null;

/**
 * Báo cáo thu nợ – giải ngân nạp từ file Excel của ngân hàng, lưu trên CSDL ("DisbursementReports", mỗi tháng một dòng).
 * Chỉ tải khi tab mở lần đầu (gọi load).
 */
export function useDisbursementReport() {
  const [reports, setReports] = useState<StoredDisbursementReport[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [period, setPeriod] = useState<string | null>(null);
  const [filter, setFilter] = useState<DisbursementFilter>('all');
  const [query, setQuery] = useState('');
  /** Mã cán bộ đang lọc; `NO_OFFICER` là khoản chưa gán; null là mọi cán bộ. */
  const [officer, setOfficer] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [officers, setOfficers] = useState<OfficerNames>({});
  const [customerNames, setCustomerNames] = useState<Map<string, string>>(() => new Map());
  const reqSeqRef = useRef(0);
  const reportsRef = useRef<StoredDisbursementReport[]>([]);

  useEffect(() => () => {
    reqSeqRef.current++;
  }, []);

  const load = useCallback(async (selectedPeriod?: string) => {
    const seq = ++reqSeqRef.current;
    setLoading(true);
    setLoadError(null);
    try {
      const [list, names, cNames] = await Promise.all([
        fetchDisbursementReportsAPI(),
        fetchLoanOfficersAPI().catch(() => ({})),
        fetchCustomerNamesByCifAPI().catch(() => new Map<string, string>()),
      ]);
      if (seq !== reqSeqRef.current) return;
      setCustomerNames(cNames);
      setOfficers(names);
      reportsRef.current = list;
      setReports(list);
      setPeriod(list.find((report) => report.period === selectedPeriod)?.period ?? latest(list));
    } catch (err) {
      if (seq !== reqSeqRef.current) return;
      setLoadError(`Không tải được báo cáo thu nợ giải ngân đã lưu: ${reportErrorMessage(err)}`);
    } finally {
      if (seq === reqSeqRef.current) {
        setLoaded(true);
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => onReportSaved((change) => {
    if (change.kind === 'disbursement') void load(change.period);
  }), [load]);

  const removeReport = async (target: string) => {
    setActionError(null);
    setRemoving(target);
    try {
      await deleteDisbursementReportAPI(target);
    } catch (err) {
      setActionError(`Không xóa được kỳ ${disbursementPeriodLabel(target)}: ${reportErrorMessage(err)}`);
      return;
    } finally {
      setRemoving(currentRemoving => (currentRemoving === target ? null : currentRemoving));
    }
    reqSeqRef.current++;
    setLoading(false);
    const next = reportsRef.current.filter(r => r.period !== target);
    reportsRef.current = next;
    setReports(next);
    setPeriod(curr => (curr === target ? latest(next) : curr));
  };

  const resolvedReports = useMemo(
    () => reports.map(r => ({ ...r, rows: applyCustomerNames(r.rows, customerNames) })),
    [reports, customerNames],
  );
  const current = resolvedReports.find(r => r.period === period) ?? null;

  // Khoản thiếu mã cán bộ được gán theo khách hàng khi chắc chắn; dùng chung cho danh sách, bộ lọc và tổng hợp.
  const assigned = useMemo(() => (current ? fillMissingOfficers(current.rows) : []), [current]);
  const rows = useMemo(
    () => filterDisbursementRows(assigned, { filter, query, officer, names: officers }),
    [assigned, filter, query, officer, officers],
  );
  const table = useMemo(() => buildDisbursementTable(rows, officers), [rows, officers]);
  const totals = useMemo(() => (current ? disbursementTotals(current.rows) : null), [current]);
  const officerSummary = useMemo(() => summarizeByOfficer(assigned), [assigned]);
  const officerTable = useMemo(
    () => (totals ? buildOfficerTable(officerSummary, totals, officers) : null),
    [officerSummary, totals, officers],
  );
  /** Số liệu 4 thẻ ở Tổng hợp: cả kỳ, hoặc của cán bộ đang chọn (kỳ này không có khoản nào của người đó thì bằng 0). */
  const cardTotals = useMemo(() => {
    if (officer === null) return totals;
    return officerSummary.find(s => s.officerCode === officer) ?? disbursementTotals([]);
  }, [officer, totals, officerSummary]);
  /** Lựa chọn của ô Cán bộ quản lý, theo thứ tự bảng tổng hợp. */
  const officerOptions = useMemo(() => officerSummary.map(s => ({
    value: s.officerCode,
    label: officerName(s.officerCode, officers),
  })), [officerSummary, officers]);

  const sections = (): DebtExportSection[] => {
    if (!current || !officerTable) return [];
    const notes = [
      filter === 'all' ? '' : DISBURSEMENT_FILTER_LABELS[filter],
      officer === null ? '' : officer === NO_OFFICER ? 'chưa gán cán bộ' : `cán bộ ${officerName(officer, officers)}`,
    ].filter(Boolean);
    const filterNote = notes.length ? ` (${notes.join(', ')})` : '';
    return disbursementExportSections(current, table, officerTable, filterNote);
  };

  const fileBase = () => `Thu_no_giai_ngan_${current?.period.slice(0, 7) ?? ''}`;

  const exportExcel = () => {
    if (!current) return;
    setActionError(null);
    try {
      downloadBytes(buildDebtReportWorkbook(sections()), `${fileBase()}.xlsx`, MIME_XLSX);
    } catch (err) {
      setActionError(reportErrorMessage(err));
    }
  };

  const exportPdf = () => {
    if (!current) return;
    setActionError(null);
    try {
      const ok = printHtmlDoc(buildDebtReportPrintHtml(sections(), formatNumber), fileBase());
      if (!ok) setActionError('Trình duyệt chặn cửa sổ in. Vui lòng thử lại.');
    } catch (err) {
      setActionError(reportErrorMessage(err));
    }
  };

  return {
    reports: resolvedReports, period, setPeriod, current, filter, setFilter, query, setQuery, officer, setOfficer, officerOptions, officerSummary,
    rows, table, totals, cardTotals, officerTable,
    loaded, loading, loadError, load, removing, removeReport, actionError,
    buildWorkbook: () => buildDebtReportWorkbook(sections()), exportExcel, exportPdf,
  };
}

export type DisbursementReportController = ReturnType<typeof useDisbursementReport>;
