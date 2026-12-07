import { useState } from 'react';
import { Link } from 'react-router';
import { useDepartmentAlerts } from '../../hooks/useDepartmentAlerts';
import { useReportOfficers } from '../../hooks/useReportOfficers';
import type { DepartmentAlertRow } from '../../lib/dashboard/departmentAlerts';
import { normalizeCif } from '../../lib/loanTracking/management';
import { reportCenterTabPath } from '../../lib/routes';
import { fmtDate } from '../../lib/utils';
import { PANEL } from '../../lib/uiClasses';

interface PanelProps {
  title: string;
  rows?: DepartmentAlertRow[];
  error: string;
  unavailable?: boolean;
  period?: string;
  path: string;
  showReportLink: boolean;
  managerName: (code: string) => string;
}

function DepartmentAlertPanel({ title, rows, error, unavailable, period, path, showReportLink, managerName }: PanelProps) {
  const [filter, setFilter] = useState<'all' | 'expired' | 'upcoming'>('all');
  const expired = rows?.filter(row => row.daysLeft < 0).length ?? 0;
  const visible = rows?.filter(row => filter === 'all' || (filter === 'expired' ? row.daysLeft < 0 : row.daysLeft >= 0));
  return (
    <section className={`${PANEL} min-w-0 overflow-hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <h3 className="text-sm font-semibold">{title}</h3>
        {period && <span className="text-xs tabular-nums text-ink-muted">{fmtDate(period)}</span>}
        {showReportLink && <Link className="text-xs font-semibold text-accent hover:underline" to={path}>Xem báo cáo</Link>}
      </div>
      {error ? <p role="alert" className="p-4 text-sm text-neg">{error}</p> :
        unavailable ? <p className="p-4 text-sm text-ink-muted">Chưa nạp báo cáo khoản vay.</p> :
        !rows ? <p className="p-4 text-sm text-ink-muted">Đang tải…</p> : (
          <>
            <div className="flex flex-wrap gap-2 px-4 py-2 text-xs">
              {([
                ['all', 'Tất cả', rows.length], ['expired', 'Quá hạn', expired],
                ['upcoming', 'Sắp đến hạn', rows.length - expired],
              ] as const).map(([id, label, count]) => (
                <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}
                  className="rounded-md border border-line px-2 py-1 aria-pressed:border-accent aria-pressed:text-accent">
                  {label} ({count})
                </button>
              ))}
            </div>
            {!visible?.length ? <p className="px-4 pb-4 text-sm text-ink-muted">Không có khoản phù hợp.</p> :
              <div className="max-h-64 overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-panel-muted">
                    <tr>
                      {['Khách hàng', 'Số tham chiếu', 'Cán bộ quản lý', 'Ngày đến hạn'].map(label => (
                        <th key={label} scope="col" className="px-3 py-2">{label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map(row => (
                      <tr key={row.key} className="border-t border-line">
                        <td className="px-3 py-2">{row.customerName || '—'}</td>
                        <td className="px-3 py-2 tabular-nums">{row.reference || '—'}</td>
                        <td className="px-3 py-2">{managerName(row.customerCode)}</td>
                        <td className={`whitespace-nowrap px-3 py-2 tabular-nums ${row.daysLeft < 0 ? 'text-neg' : 'text-warn'}`}>{fmtDate(row.date)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>}
          </>
        )}
    </section>
  );
}

export function DepartmentAlertPanels({ showReportLink }: { showReportLink: boolean }) {
  const { alerts, rate, alertError, rateError } = useDepartmentAlerts();
  const officers = useReportOfficers();
  const managerName = (cif: string) => officers.names[officers.codes.get(normalizeCif(cif)) ?? ''] ?? '—';
  return (
    <div className="grid min-w-0 gap-4 xl:grid-cols-2">
      {officers.error && <p role="alert" className="text-sm text-neg xl:col-span-2">{officers.error}</p>}
      <DepartmentAlertPanel title="Đến hạn điều chỉnh lãi suất" rows={rate?.rows} error={rateError} unavailable={rate === null}
        period={rate?.period} path={reportCenterTabPath('loan-tracking')} showReportLink={showReportLink} managerName={managerName} />
      {([
        ['credit', 'Hạn mức tín dụng đến hạn'], ['kunn', 'Giấy nhận nợ đến hạn'], ['collateral', 'Định giá tài sản bảo đảm'],
      ] as const).map(([id, title]) => (
        <DepartmentAlertPanel key={id} title={title} rows={alerts?.[id]} error={alertError}
          path={`${reportCenterTabPath('alerts')}&alert=${id}`} showReportLink={showReportLink} managerName={managerName} />
      ))}
    </div>
  );
}
