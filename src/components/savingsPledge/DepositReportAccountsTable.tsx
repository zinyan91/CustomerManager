import type { CustomerDepositAccountReport } from '../../lib/api/depositReportAccountsApi';
import { fmtDate, fmtNumber, formatPercentWith } from '../../lib/utils';

export function DepositReportAccountsTable({ report }: { report: CustomerDepositAccountReport }) {
  const total = report.accounts.reduce((sum, account) => sum + account.BalanceVnd, 0);
  return (
    <div data-workspace-panel className="overflow-x-auto bg-panel">
      <table aria-label={`Tài khoản FIXDEP ngày ${fmtDate(report.period)}`} className="w-full whitespace-nowrap text-xs">
        <thead className="border-b border-line bg-panel-muted text-left text-ink-muted">
          <tr>
            <th scope="col" className="px-4 py-3">Số tài khoản</th>
            <th scope="col" className="px-4 py-3">Ngày mở</th>
            <th scope="col" className="px-4 py-3">Ngày đáo hạn</th>
            <th scope="col" className="px-4 py-3 text-right">Lãi suất</th>
            <th scope="col" className="px-4 py-3 text-right">Số dư quy đổi (VNĐ)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {report.accounts.map(account => (
            <tr key={account.Account}>
              <th scope="row" className="px-4 py-2.5 text-left font-medium tabular-nums">
                {account.Account}
                {account.CoreAccount !== account.Account && <div className="text-ink-muted">TCBS {account.CoreAccount}</div>}
              </th>
              <td className="px-4 py-2.5">{account.OpenDate ? fmtDate(account.OpenDate) : '—'}</td>
              <td className="px-4 py-2.5">{account.MaturityDate ? fmtDate(account.MaturityDate) : '—'}</td>
              <td className="px-4 py-2.5 text-right tabular-nums">
                {account.InterestPercent === null ? '—' : formatPercentWith(account.InterestPercent / 100)}
              </td>
              <td className="px-4 py-2.5 text-right tabular-nums">{fmtNumber(account.BalanceVnd)}</td>
            </tr>
          ))}
          <tr className="border-t border-line font-semibold">
            <th scope="row" colSpan={4} className="px-4 py-2.5 text-left">Tổng cộng</th>
            <td className="px-4 py-2.5 text-right tabular-nums">{fmtNumber(total)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
