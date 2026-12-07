import { TABLE_CELL, TABLE_HEAD } from '../../lib/uiClasses';
import { fmtDate, fmtNumber, fmtRate } from '../../lib/utils';
import type { Customer, SavingsBook } from '../../types';
import type { SavingsPortfolioRow } from '../../lib/savingsPortfolio';

interface Props {
  rows: SavingsPortfolioRow[];
  customers: Customer[];
  period: string | null;
  selectedId: number | null;
  onSelect: (book: SavingsBook) => void;
}

export function SavingsBookTable({ rows, customers, period, selectedId, onSelect }: Props) {
  const names = new Map(customers.map(customer => [customer.Id, customer.FullName]));
  const total = rows.reduce((sum, row) => row.manualBook?.IsClosed ? sum : sum + (row.balanceVnd ?? 0), 0);
  return (
    <div className="min-w-0 overflow-x-auto">
      <table aria-label="Sổ tiết kiệm" className="w-full min-w-[620px] whitespace-nowrap text-xs">
        {period && <caption className="border-b border-line px-4 py-2 text-left text-ink-muted">Kỳ số dư {fmtDate(period)}</caption>}
        <thead>
          <tr className={TABLE_HEAD}>
            <th scope="col" className={`${TABLE_CELL} text-left`}>Số sổ / Số tài khoản</th>
            <th scope="col" className={`${TABLE_CELL} text-left`}>Khách hàng</th>
            <th scope="col" className={`${TABLE_CELL} text-left`}>Ngày mở</th>
            <th scope="col" className={`${TABLE_CELL} text-left`}>Ngày đáo hạn</th>
            <th scope="col" className={`${TABLE_CELL} text-right`}>Lãi suất</th>
            <th scope="col" className={`${TABLE_CELL} text-right`}>Số tiền (VNĐ)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map(row => {
            const book = row.manualBook;
            const selected = book !== undefined && book.Id === selectedId;
            return <tr key={row.id} className={selected ? 'bg-accent-soft/60' : undefined}>
              <th scope="row" className={`${TABLE_CELL} text-left font-medium tabular-nums`}>
                {book ? <button type="button" aria-pressed={selected} className="text-accent hover:underline"
                  onClick={() => onSelect(book)}>{row.number}</button> : row.number}
                {row.coreNumber && row.coreNumber !== row.number && <div className="text-ink-muted">TCBS {row.coreNumber}</div>}
                {book?.IsClosed && <div className="text-ink-muted">Đã tất toán</div>}
              </th>
              <td className={TABLE_CELL}>{names.get(row.customerId) ?? '—'}</td>
              <td className={TABLE_CELL}>{fmtDate(row.openDate)}</td>
              <td className={TABLE_CELL}>{fmtDate(row.maturityDate)}</td>
              <td className={`${TABLE_CELL} text-right tabular-nums`}>{row.rate === null ? '—' : fmtRate(row.rate)}</td>
              <td className={`${TABLE_CELL} text-right tabular-nums`}>{row.balanceVnd === null
                ? book ? `${fmtNumber(book.Amount)} ${book.Currency}` : '—' : fmtNumber(row.balanceVnd)}</td>
            </tr>;
          })}
          <tr className="border-t border-line font-semibold">
            <th scope="row" colSpan={5} className={`${TABLE_CELL} text-left`}>Tổng còn hiệu lực</th>
            <td className={`${TABLE_CELL} text-right tabular-nums`}>{fmtNumber(total)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
