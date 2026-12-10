import type { DepartmentAlertRow } from '../../lib/dashboard/departmentAlerts';
import { fmtDate } from '../../lib/utils';

function dueStatus(daysLeft: number) {
  if (daysLeft < 0) return `Quá hạn ${-daysLeft} ngày`;
  if (daysLeft === 0) return 'Đến hạn hôm nay';
  return `Còn ${daysLeft} ngày`;
}

export function DepartmentAlertTable({ rows, managerName, titleId }: {
  rows: DepartmentAlertRow[];
  managerName: (code: string) => string;
  titleId: string;
}) {
  return (
    <div role="region" aria-labelledby={titleId} tabIndex={0}
      className="max-h-64 overflow-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent">
      <table className="w-full text-left text-xs" aria-labelledby={titleId}>
        <thead className="sticky top-0 z-20 bg-panel-muted">
          <tr>
            <th scope="col" className="sticky left-0 z-10 w-40 min-w-36 max-w-48 bg-panel-muted px-3 py-2">Khách hàng</th>
            {['Số tham chiếu', 'Cán bộ quản lý', 'Ngày đến hạn'].map(label => (
              <th key={label} scope="col" className="whitespace-nowrap px-3 py-2">{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.key} className="group border-t border-line hover:bg-surface">
              <th scope="row" className="sticky left-0 z-10 max-w-48 wrap-anywhere bg-panel px-3 py-2 font-medium group-hover:bg-surface">{row.customerName || '—'}</th>
              <td className="max-w-48 wrap-anywhere px-3 py-2 tabular-nums">{row.reference || '—'}</td>
              <td className="px-3 py-2">{managerName(row.customerCode)}</td>
              <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                <time dateTime={row.date}>{fmtDate(row.date)}</time>
                <span className={`block font-semibold ${row.daysLeft < 0 ? 'text-neg' : 'text-warn'}`}>{dueStatus(row.daysLeft)}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
