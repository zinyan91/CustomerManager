import { useCallback, useMemo, useState } from 'react';
import type { DisbursementReport } from '../types/disbursementReport';
import { periodLabel } from '../lib/debtReport/transitions';
import { buildDebtReportPrintHtml, buildDebtReportWorkbook, type DebtExportSection } from '../lib/debtReport/exportFiles';
import {
  buildDisbursementTable, buildOfficerTable, DISBURSEMENT_FILTER_LABELS, disbursementTotals, fillMissingOfficers,
  filterDisbursementRows, NO_OFFICER, summarizeByOfficer, type DisbursementFilter,
} from '../lib/disbursementReport/summary';
import {
  deleteDisbursementReportAPI, fetchDisbursementReportsAPI, saveDisbursementReportAPI, type StoredDisbursementReport,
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

const formatNumber = (n: number) => fmtNumber(n, '');

/** Các kỳ đã lưu, cũ trước mới sau; nạp lại cùng kỳ thì thay bản cũ. */
function mergeReports(current: StoredDisbursementReport[], incoming: StoredDisbursementReport[]): StoredDisbursementReport[] {
  const map = new Map(current.map(r => [r.period, r]));
  for (const r of incoming) map.set(r.period, r);
  return [...map.values()].sort((a, b) => a.period.localeCompare(b.period));
}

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
  const [importing, setImporting] = useState(false);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [officers, setOfficers] = useState<OfficerNames>({});
  const [customerNames, setCustomerNames] = useState<Map<string, string>>(() => new Map());

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      // Không đọc được danh mục cán bộ thì vẫn xem được báo cáo, chỉ hiện mã thay tên.
      const [list, names, cNames] = await Promise.all([
        fetchDisbursementReportsAPI(),
        fetchLoanOfficersAPI().catch(() => ({})),
        fetchCustomerNamesByCifAPI().catch(() => new Map<string, string>()),
      ]);
      setCustomerNames(cNames);
      setOfficers(names);
      setReports(list);
      setPeriod(latest(list));
    } catch (err) {
      setLoadError(`Không tải được báo cáo thu nợ giải ngân đã lưu: ${reportErrorMessage(err)}`);
    } finally {
      setLoaded(true);
      setLoading(false);
    }
  }, []);

  const importFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setImporting(true);
    setImportErrors([]);
    const saved: StoredDisbursementReport[] = [];
    const errors: string[] = [];
    try {
      // Thư viện đọc Excel nặng: chỉ tải khi người dùng nạp file.
      const [{ parseDisbursementWorkbook }, names] = await Promise.all([
        import('../lib/disbursementReport/parseWorkbook'),
        fetchCustomerNamesByCifAPI().catch(() => customerNames),
      ]);
      if (names.size > 0) setCustomerNames(names);
      for (const file of files) {
        let parsed: DisbursementReport;
        try {
          const raw = parseDisbursementWorkbook(await file.arrayBuffer(), file.name);
          parsed = { ...raw, rows: applyCustomerNames(raw.rows, names) };
        } catch (err) {
          errors.push(reportErrorMessage(err));
          continue;
        }
        try {
          saved.push(await saveDisbursementReportAPI(parsed));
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
    const merged = mergeReports(reports, saved);
    setReports(merged);
    setPeriod(saved[saved.length - 1].period);
  };

  const removeReport = async (target: string) => {
    setActionError(null);
    setRemoving(target);
    try {
      await deleteDisbursementReportAPI(target);
    } catch (err) {
      setActionError(`Không xóa được kỳ ${periodLabel(target)}: ${reportErrorMessage(err)}`);
      return;
    } finally {
      setRemoving(null);
    }
    const next = reports.filter(r => r.period !== target);
    setReports(next);
    if (period === target) setPeriod(latest(next));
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
    label: s.officerCode === NO_OFFICER || !officers[s.officerCode] ? s.officerCode : `${officers[s.officerCode]} (${s.officerCode})`,
  })), [officerSummary, officers]);

  const sections = (): DebtExportSection[] => {
    if (!current || !officerTable) return [];
    const label = periodLabel(current.period);
    const notes = [
      filter === 'all' ? '' : DISBURSEMENT_FILTER_LABELS[filter],
      officer === null ? '' : officer === NO_OFFICER ? 'chưa gán cán bộ' : `cán bộ ${officerName(officer, officers)}`,
    ].filter(Boolean);
    const filterNote = notes.length ? ` (${notes.join(', ')})` : '';
    return [
      { sheetName: `Thu no giai ngan ${label.replace('/', '-')}`, title: `Thu nợ giải ngân ${label}${filterNote}`, table },
      { sheetName: `Theo can bo ${label.replace('/', '-')}`, title: `Thu nợ giải ngân ${label} theo cán bộ quản lý`, table: officerTable },
    ];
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
    loaded, loading, loadError, load, removing, importing, importErrors, importFiles, removeReport, actionError,
    exportExcel, exportPdf,
  };
}

export type DisbursementReportController = ReturnType<typeof useDisbursementReport>;
