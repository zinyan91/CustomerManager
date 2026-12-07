import { useMemo, useState, type FormEvent } from 'react';
import { useLoanTrackingReport } from '../../hooks/useLoanTrackingReport';
import { foldVi } from '../../lib/textFold';
import { todayIso } from '../../lib/utils';
import { ErrorState, EmptyState, LoadingState } from '../ui/FeedbackStates';
import { Button } from '../ui/Button';

const PAGE_SIZE = 50;
const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 4 });
const dateLabel = (iso: string | null) => iso ? iso.split('-').reverse().join('/') : '—';
const amount = (value: number | null) => value === null ? '—' : number.format(value);
const control = 'rounded-md border border-line bg-panel px-2.5 py-1.5 text-sm text-ink';

export function LoanTrackingWorkspace() {
  const report = useLoanTrackingReport();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const filtered = useMemo(() => {
    const key = foldVi(query.trim());
    return report.rows.filter(row => foldVi(`${row.account} ${row.customerCode} ${row.customerName} ${row.unitCode}`).includes(key));
  }, [report.rows, query]);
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
      {report.message && <p role="status" className="px-4 py-2 text-pos">{report.message}</p>}
      {report.loadError ? <ErrorState message={report.loadError} onRetry={report.reload} /> : report.loading ? <LoadingState /> :
        report.periods.length === 0 ? <EmptyState title="Chưa có báo cáo khoản vay" /> : (
          <>
            <div className="flex flex-wrap items-end gap-3 px-4 py-3">
              <label className="grid gap-1">
                <span>Kỳ đã nạp</span>
                <select className={control} value={report.selectedPeriod} onChange={event => {
                  report.selectPeriod(event.target.value);
                  setPage(0);
                }}>
                  {report.periods.map(item => <option key={item.period} value={item.period}>{dateLabel(item.period)}</option>)}
                </select>
              </label>
              <label className="grid gap-1">
                <span>Tìm theo số tài khoản hoặc khách hàng</span>
                <input type="search" className={control} value={query} onChange={event => {
                  setQuery(event.target.value);
                  setPage(0);
                }} />
              </label>
            </div>
            {report.rowError ? <ErrorState message={report.rowError} onRetry={report.reload} /> :
              !report.rows.length ? <LoadingState /> :
              !visible.length ? <EmptyState title="Không tìm thấy khoản vay" /> : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs whitespace-nowrap">
                      <thead className="bg-panel-muted text-ink">
                        <tr>
                          {['Đơn vị', 'Số tài khoản', 'Mã KH', 'Khách hàng', 'Dư nợ TCBS', 'Dư nợ quy đổi', 'Lãi suất', 'Đáo hạn', 'Điều chỉnh lãi tiếp theo', 'Đến hạn kỳ tiếp theo'].map((title, index) =>
                            <th key={title} scope="col" className={`px-3 py-2 font-semibold ${index >= 4 && index <= 6 ? 'text-right' : ''}`}>{title}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {visible.map(row => (
                          <tr className="border-b border-line" key={JSON.stringify([row.unitCode, row.account])}>
                            <td className="px-3 py-2">{row.unitCode}</td>
                            <th scope="row" className="px-3 py-2 font-semibold tabular-nums">{row.account}</th>
                            <td className="px-3 py-2 tabular-nums">{row.customerCode}</td>
                            <td className="px-3 py-2">{row.customerName || '—'}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{amount(row.balance)}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{amount(row.convertedBalance)}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{row.rate === null ? '—' : `${amount(row.rate)}%`}</td>
                            <td className="px-3 py-2 tabular-nums">{dateLabel(row.maturity)}</td>
                            <td className="px-3 py-2 tabular-nums">{dateLabel(row.nextRateDate)}</td>
                            <td className="px-3 py-2 tabular-nums">{dateLabel(row.nextDueDate)}</td>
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
