import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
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

const PAGE_SIZE = 50;
const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 4 });
const amount = (value: number | null) => value === null ? '—' : number.format(value);
const control = 'rounded-md border border-line bg-panel px-2.5 py-1.5 text-sm text-ink';

export function LoanTrackingWorkspace() {
  const report = useLoanTrackingReport();
  const officers = useReportOfficers();
  const [query, setQuery] = useState('');
  const [officer, setOfficer] = useState<string | null>(null);
  const [page, setPage] = useState(0);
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
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(totalPages - 1, 0));
  const visible = filtered.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const replacing = report.periods.some(item => item.period === report.importDate);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (replacing && !window.confirm(`Thay dữ liệu khoản vay ngày ${dateLabel(report.importDate)} bằng file đã chọn?`)) return;
    setPage(0);
    void report.importReport(replacing);
  };

  return (
    <section className="text-sm">
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3 px-4 py-3 border-b border-line">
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
      </form>
      {report.importError && <p role="alert" className="px-4 py-2 bg-neg-soft text-neg">{report.importError}</p>}
      {officers.error && <p role="alert" className="px-4 py-2 bg-neg-soft text-neg">{officers.error}</p>}
      {report.message && <p role="status" className="px-4 py-2 text-pos">{report.message}</p>}
      {report.loadError ? <ErrorState message={report.loadError} onRetry={report.reload} /> : report.loading ? <LoadingState /> :
        report.periods.length === 0 ? <EmptyState title="Chưa có báo cáo khoản vay" /> : (
          <>
            <div className="flex flex-wrap items-end gap-3 px-4 py-3">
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
              <Button type="button" size="sm" variant="secondary" disabled={!filtered.length || !!report.rowError || officers.loading || !!officers.error}
                onClick={() => downloadBytes(buildLoanTrackingWorkbook(filtered, today), `Khoan-vay-${report.selectedPeriod}.xlsx`, MIME_XLSX)}>
                Xuất Excel
              </Button>
            </div>
            {report.rowError ? <ErrorState message={report.rowError} onRetry={report.reload} /> :
              !report.rows.length ? <LoadingState /> :
              !visible.length ? <EmptyState title="Không tìm thấy khoản vay" /> : (
                <>
                  <LoanTrackingDateLegend />
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs whitespace-nowrap">
                      <thead className="bg-panel-muted text-ink">
                        <tr>
                          {LOAN_HEADERS.map((title, index) =>
                            <th key={title} scope="col" className={`px-3 py-2 whitespace-normal font-semibold ${index >= 6 && index <= 8 ? 'text-right' : ''}`}>{title}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {visible.map(row => (
                          <tr className="border-b border-line" key={JSON.stringify([row.unitCode, row.account])}>
                            <td className="px-3 py-2">{row.unitCode}</td>
                            <th scope="row" className="px-3 py-2 font-semibold tabular-nums">{displayLoanTrackingCode(row.account, 'account')}</th>
                            <td className="px-3 py-2 tabular-nums">{displayLoanTrackingCode(row.customerCode, 'cif')}</td>
                            <td className="px-3 py-2">{row.customerName || '—'}</td>
                            <td className="px-3 py-2 tabular-nums">{row.officerCode || '—'}</td>
                            <td className="px-3 py-2">{row.officerName}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{amount(row.balance)}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{amount(row.convertedBalance)}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{row.rate === null ? '—' : `${amount(row.rate)}%`}</td>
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
    </section>
  );
}
