import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Upload } from 'lucide-react';
import { useLoanTrackingReport } from '../../hooks/useLoanTrackingReport';
import { useReportOfficers } from '../../hooks/useReportOfficers';
import { foldVi } from '../../lib/textFold';
import { todayIso } from '../../lib/utils';
import { displayLoanTrackingCode, normalizeCif } from '../../lib/loanTracking/management';
import { kunnSchedulePath } from '../../lib/customerRoutes';
import { buildLoanTrackingWorkbook, loanDateLabel as dateLabel, LOAN_HEADERS, summarizeLoansByOfficer } from '../../lib/loanTracking/exportWorkbook';
import { downloadBytes } from '../../lib/xlsExport';
import { MIME_XLSX } from '../../lib/xlsxWriter';
import { LoanTrackingDateCell, LoanTrackingDateLegend } from './LoanTrackingDateCell';
import { ErrorState, EmptyState, LoadingState } from '../ui/FeedbackStates';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';

const PAGE_SIZE = 50;
const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 4 });
const amount = (value: number | null) => value === null ? '—' : number.format(value);
const control = 'rounded-md border border-line bg-panel px-2.5 py-1.5 text-xs text-ink';

export function LoanTrackingWorkspace() {
  const report = useLoanTrackingReport();
  const officers = useReportOfficers();
  const [query, setQuery] = useState('');
  const [officer, setOfficer] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [showImport, setShowImport] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const today = todayIso();
  const managedRows = useMemo(() => report.rows.map(row => {
    const officerCode = officers.codes.get(normalizeCif(row.customerCode)) ?? '';
    return { ...row, officerCode, officerName: officers.names[officerCode] ?? 'Chưa xác định' };
  }), [report.rows, officers.codes, officers.names]);
  const officerGroups = useMemo(() => summarizeLoansByOfficer(managedRows), [managedRows]);
  const filtered = useMemo(() => {
    const key = foldVi(query.trim());
    return managedRows.filter(row => (officer === null || row.officerCode === officer) &&
      foldVi(`${row.account} ${row.customerCode} ${displayLoanTrackingCode(row.account, 'account')} ${displayLoanTrackingCode(row.customerCode, 'cif')} ${row.customerName} ${row.unitCode} ${row.officerCode} ${row.officerName} ${row.kunn?.number ?? ''}`).includes(key));
  }, [managedRows, query, officer]);
  const filteredTotals = useMemo(() => filtered.reduce(
    (acc, r) => ({
      balance: acc.balance + (r.balance ?? 0),
      convertedBalance: acc.convertedBalance + (r.convertedBalance ?? 0),
    }),
    { balance: 0, convertedBalance: 0 },
  ), [filtered]);
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(totalPages - 1, 0));
  const visible = filtered.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const replacing = report.periods.some(item => item.period === report.importDate);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (replacing) {
      setConfirmReplace(true);
      return;
    }
    setPage(0);
    void report.importReport(false);
  };

  return (
    <section className="text-xs">
      <div className="flex flex-wrap items-end justify-between gap-3 px-4 py-3 border-b border-line">
        <div className="flex flex-wrap items-end gap-3">
          <Button type="button" size="sm" variant="secondary" aria-expanded={showImport}
            onClick={() => setShowImport(v => !v)} leftIcon={<Upload className="w-3.5 h-3.5" />}>
            Nạp file Excel
          </Button>
          {report.periods.length > 0 && !report.loadError && !report.loading && (
            <>
              <label className="grid gap-1">
                <span>Kỳ đã nạp</span>
                <select className={control} value={report.selectedPeriod} onChange={event => {
                  report.selectPeriod(event.target.value);
                  setOfficer(null);
                  setPage(0);
                }}>
                  {report.periods.map(item => <option key={item.period} value={item.period}>{dateLabel(item.period)}</option>)}
                </select>
              </label>
              <label className="grid gap-1">
                <span>Tìm tài khoản, khách hàng hoặc KUNN</span>
                <input type="search" className={control} value={query} onChange={event => {
                  setQuery(event.target.value);
                  setPage(0);
                }} />
              </label>
              <label className="grid gap-1">
                <span>Cán bộ quản lý</span>
                <select aria-label="Cán bộ quản lý" className={control} disabled={officers.loading || !!officers.error}
                  value={officer ?? '*'} onChange={event => {
                  setOfficer(event.target.value === '*' ? null : event.target.value);
                  setPage(0);
                }}>
                  <option value="*">Tất cả cán bộ</option>
                  {officerGroups.map(group => (
                    <option key={group.code} value={group.code}>
                      {group.code ? `${group.name} (${group.code})` : group.name} · {group.count}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
        </div>
        {report.periods.length > 0 && !report.loadError && !report.loading && (
          <Button type="button" size="sm" variant="secondary" disabled={!filtered.length || !!report.rowError || officers.loading || !!officers.error}
            onClick={() => downloadBytes(buildLoanTrackingWorkbook(filtered, today), `Khoan-vay-${report.selectedPeriod}.xlsx`, MIME_XLSX)}>
            Xuất Excel
          </Button>
        )}
      </div>
      {showImport && (
        <form onSubmit={submit} className="workspace-toolbar flex flex-wrap items-end gap-3 px-4 py-3 border-b border-line">
          <label className="grid gap-1">
            <span>Ngày chốt số liệu</span>
            <input type="date" required max={todayIso()} className={control} value={report.importDate}
              disabled={report.importing} onChange={event => report.setImportDate(event.target.value)} />
          </label>
          <label className="grid gap-1 min-w-0">
            <span>File khoản vay (.xlsx)</span>
            <input key={report.message} type="file" accept=".xlsx" required className={`${control} max-w-full file:mr-2`}
              disabled={report.importing} onChange={event => report.setFile(event.target.files?.[0] ?? null)} />
          </label>
          <Button type="submit" size="sm" disabled={report.importing || report.loading || !!report.loadError || !report.file || !report.importDate}>
            {report.importing ? 'Đang nạp…' : replacing ? 'Nạp lại báo cáo' : 'Nạp báo cáo'}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setShowImport(false)}>Đóng</Button>
        </form>
      )}
      {report.importError && <p role="alert" className="px-4 py-2 bg-neg-soft text-neg">{report.importError}</p>}
      {officers.error && <p role="alert" className="px-4 py-2 bg-neg-soft text-neg">{officers.error}</p>}
      {report.message && <p role="status" className="px-4 py-2 text-pos">{report.message}</p>}
      {report.loadError ? <ErrorState message={report.loadError} onRetry={report.reload} /> : report.loading ? <LoadingState /> :
        report.periods.length === 0 ? <EmptyState title="Chưa có báo cáo khoản vay" /> : (
          <>
            {report.rowError ? <ErrorState message={report.rowError} onRetry={report.reload} /> :
              !report.rows.length ? <LoadingState /> :
              !visible.length ? <EmptyState title="Không tìm thấy khoản vay" /> : (
                <>
                  <LoanTrackingDateLegend />
                  <div className="report-table-scroll bg-panel">
                    <table className="table-fintech w-full text-left text-xs whitespace-nowrap">
                      <thead>
                        <tr>
                          {LOAN_HEADERS.map((title, index) => {
                            const sticky = index === 1
                              ? 'sticky left-0 z-30 bg-panel-muted w-[8.5rem] min-w-[8.5rem]'
                              : index === 3
                                ? 'sticky left-[8.5rem] z-30 bg-panel-muted min-w-[12rem] border-r border-line'
                                : '';
                            return (
                              <th key={title} scope="col" className={`px-3 py-2 whitespace-normal font-semibold ${index >= 6 && index <= 8 ? 'text-right' : ''} ${sticky}`}>
                                {title}
                              </th>
                            );
                          })}
                        </tr>
                      </thead>
                      <tbody>
                        {visible.map(row => (
                          <tr className="group border-b border-line hover:bg-surface" key={JSON.stringify([row.unitCode, row.account])}>
                            <td className="px-3 py-2">{row.unitCode}</td>
                            <th scope="row" className="px-3 py-2 font-semibold tabular-nums sticky left-0 z-[1] bg-panel group-hover:bg-surface w-[8.5rem] min-w-[8.5rem]">
                              {displayLoanTrackingCode(row.account, 'account')}
                            </th>
                            <td className="px-3 py-2 tabular-nums">{displayLoanTrackingCode(row.customerCode, 'cif')}</td>
                            <td className="px-3 py-2 sticky left-[8.5rem] z-[1] bg-panel group-hover:bg-surface min-w-[12rem] border-r border-line">
                              {row.customerName || '—'}
                            </td>
                            <td className="px-3 py-2 tabular-nums">{row.officerCode || '—'}</td>
                            <td className="px-3 py-2">{row.officerName}</td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums">{amount(row.balance)}</td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums">{amount(row.convertedBalance)}</td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums">
                              {row.rate === null ? '—' : <span className="text-accent font-medium">{amount(row.rate)}%</span>}
                            </td>
                            <LoanTrackingDateCell date={row.maturity} today={today} />
                            <LoanTrackingDateCell date={row.nextRateDate} today={today} />
                            <LoanTrackingDateCell date={row.nextDueDate} today={today} />
                            <td className="px-3 py-2">
                              {row.kunn ? <Link className="font-medium text-accent hover:underline" to={kunnSchedulePath(row.kunn.customerId, row.kunn.id)}>
                                {row.kunn.number}
                              </Link> : '—'}
                            </td>
                          </tr>
                        ))}
                        <tr className="bg-panel-muted font-bold">
                          <td colSpan={6} className="px-3 py-2 text-center bg-panel-muted sticky left-0 z-[1] border-r border-line">
                            TỔNG CỘNG
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">{amount(filteredTotals.balance)}</td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">{amount(filteredTotals.convertedBalance)}</td>
                          <td colSpan={5} className="px-3 py-2" />
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2 px-4 py-3">
                    <span className="tabular-nums">{currentPage * PAGE_SIZE + 1}–{currentPage * PAGE_SIZE + visible.length} / {filtered.length}</span>
                    <Button type="button" size="sm" variant="secondary" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Trang trước</Button>
                    <Button type="button" size="sm" variant="secondary" disabled={currentPage + 1 >= totalPages} onClick={() => setPage(currentPage + 1)}>Trang sau</Button>
                  </div>
                </>
              )}
          </>
        )}
      <ConfirmDialog
        open={confirmReplace}
        tone="danger"
        title="Nạp lại dữ liệu khoản vay"
        message={`Thay dữ liệu khoản vay ngày ${dateLabel(report.importDate)} bằng file đã chọn?`}
        confirmText="Nạp lại"
        onCancel={() => setConfirmReplace(false)}
        onConfirm={() => {
          setConfirmReplace(false);
          setPage(0);
          void report.importReport(true);
        }}
      />
    </section>
  );
}
