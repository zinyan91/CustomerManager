import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useLoanTrackingReport } from '../../hooks/useLoanTrackingReport';
import { useReportOfficers } from '../../hooks/useReportOfficers';
import { foldVi } from '../../lib/textFold';
import { todayIso } from '../../lib/utils';
import { displayLoanTrackingCode, normalizeCif } from '../../lib/loanTracking/management';
import { kunnSchedulePath } from '../../lib/customerRoutes';
import { buildLoanTrackingWorkbook, LOAN_HEADERS, summarizeLoansByOfficer } from '../../lib/loanTracking/exportWorkbook';
import { loanTrackingPeriodOptions } from '../../lib/loanTracking/uploadDate';
import { downloadBytes } from '../../lib/xlsExport';
import { MIME_XLSX } from '../../lib/xlsxWriter';
import { LoanTrackingDateCell, LoanTrackingDateLegend } from './LoanTrackingDateCell';
import { ReportTableViewport } from './ReportTableViewport';
import { ErrorState, EmptyState, LoadingState } from '../ui/FeedbackStates';
import { Button } from '../ui/Button';

const PAGE_SIZE = 50;
const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 4 });
const amount = (value: number | null) => value === null ? '—' : number.format(value);
const control = 'rounded-md border border-line bg-panel px-2.5 py-1.5 text-xs text-ink';
const accountColumn = 'sm:sticky sm:left-0 w-[8.5rem] min-w-[8.5rem]';
const customerColumn = 'sticky left-0 sm:left-[8.5rem] min-w-[8rem] max-w-[9rem] whitespace-normal wrap-break-word sm:min-w-[12rem] sm:max-w-none border-r border-line';

export function LoanTrackingWorkspace() {
  const report = useLoanTrackingReport();
  const officers = useReportOfficers();
  const [query, setQuery] = useState('');
  const [officer, setOfficer] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const today = todayIso();
  const managedRows = useMemo(() => report.rows.map(row => {
    const officerCode = officers.codes.get(normalizeCif(row.customerCode)) ?? '';
    return { ...row, officerCode, officerName: officers.names[officerCode] ?? (officerCode || 'Chưa xác định') };
  }), [report.rows, officers.codes, officers.names]);
  const officerGroups = useMemo(() => summarizeLoansByOfficer(managedRows), [managedRows]);
  const filtered = useMemo(() => {
    const key = foldVi(query.trim());
    return managedRows.filter(row => (officer === null || row.officerCode === officer) &&
      foldVi(`${row.account} ${row.customerCode} ${displayLoanTrackingCode(row.account, 'account')} ${displayLoanTrackingCode(row.customerCode, 'cif')} ${row.customerName} ${row.unitCode} ${row.officerCode} ${row.officerName} ${row.kunn?.number ?? ''}`).includes(key));
  }, [managedRows, query, officer]);
  const convertedTotal = useMemo(() => filtered.reduce((sum, row) => sum + (row.convertedBalance ?? 0), 0), [filtered]);
  const periodOptions = useMemo(() => loanTrackingPeriodOptions(report.periods), [report.periods]);
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(totalPages - 1, 0));
  const visible = filtered.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  return (
    <section className="text-xs">
      <div className="flex flex-wrap items-end justify-between gap-3 px-4 py-3 border-b border-line">
        <div className="flex flex-wrap items-end gap-3">
          {report.periods.length > 0 && !report.loadError && !report.loading && (
            <>
              <label className="grid gap-1">
                <span>Kỳ đã nạp</span>
                <select className={control} value={report.selectedPeriod} onChange={event => {
                  report.selectPeriod(event.target.value);
                  setOfficer(null);
                  setPage(0);
                }}>
                  {periodOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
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
                      {group.name} · {group.count}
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
      {officers.error && <p role="alert" className="px-4 py-2 bg-neg-soft text-neg">{officers.error}</p>}
      {report.loadError ? <ErrorState message={report.loadError} onRetry={report.reload} /> : report.loading ? <LoadingState /> :
        report.periods.length === 0 ? <EmptyState title="Chưa có báo cáo khoản vay" /> : (
          <>
            {report.rowError ? <ErrorState message={report.rowError} onRetry={report.reload} /> :
              !report.rows.length ? <LoadingState /> :
              !visible.length ? <EmptyState title="Không tìm thấy khoản vay" /> : (
                <>
                  <LoanTrackingDateLegend />
                  <ReportTableViewport label="Bảng theo dõi khoản vay và lãi suất"
                    scrollKey={JSON.stringify([report.selectedPeriod, query, officer, currentPage])} footer={(
                    <div className="flex flex-wrap items-center justify-end gap-2 px-4 py-3">
                      <span className="tabular-nums">{currentPage * PAGE_SIZE + 1}–{currentPage * PAGE_SIZE + visible.length} / {filtered.length}</span>
                      <Button type="button" size="sm" variant="secondary" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Trang trước</Button>
                      <Button type="button" size="sm" variant="secondary" disabled={currentPage + 1 >= totalPages} onClick={() => setPage(currentPage + 1)}>Trang sau</Button>
                    </div>
                  )}>
                    <table className="table-fintech w-full text-left text-xs whitespace-nowrap">
                      <thead>
                        <tr>
                          {LOAN_HEADERS.map((title, index) => {
                            const sticky = index === 1
                              ? `${accountColumn} z-30 bg-panel-muted`
                              : index === 3
                                ? `${customerColumn} z-30 bg-panel-muted`
                                : '';
                            return (
                              <th key={title} scope="col" className={`px-3 py-2 whitespace-normal font-semibold ${index === 5 || index === 6 ? 'text-right' : ''} ${sticky}`}>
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
                            <th scope="row" className={`px-3 py-2 font-semibold tabular-nums z-[1] bg-panel group-hover:bg-surface ${accountColumn}`}>
                              {displayLoanTrackingCode(row.account, 'account')}
                            </th>
                            <td className="px-3 py-2 tabular-nums">{displayLoanTrackingCode(row.customerCode, 'cif')}</td>
                            <td className={`px-3 py-2 z-[1] bg-panel group-hover:bg-surface ${customerColumn}`}>
                              {row.customerName || '—'}
                            </td>
                            <td className="px-3 py-2">{row.officerName}</td>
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
                          <td colSpan={5} className="px-3 py-2 text-center bg-panel-muted sticky left-0 z-[1] border-r border-line">
                            TỔNG CỘNG
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">{amount(convertedTotal)}</td>
                          <td colSpan={5} className="px-3 py-2" />
                        </tr>
                      </tbody>
                    </table>
                  </ReportTableViewport>
                </>
              )}
          </>
        )}
    </section>
  );
}
