import { depositLabels } from '../../lib/depositMovement';
import { TABLE_CELL, TABLE_HEAD } from '../../lib/uiClasses';
import { fmtDate, fmtNumber, fmtRate } from '../../lib/utils';
import type { SavingsBook } from '../../types';
import type { SavingsReportRow } from '../../lib/savingsPortfolioReport';
import { LoanTrackingDateCell } from '../reports/LoanTrackingDateCell';

interface Props {
  rows: SavingsReportRow[];
  total: number;
  period: string | null;
  today: string;
  selectedId: number | null;
  onSelect?: (book: SavingsBook) => void;
}

export function SavingsBookTable({ rows, total, period, today, selectedId, onSelect }: Props) {
  return (
    <div className="min-w-0 overflow-x-auto">
      <table aria-label="Sổ tiết kiệm" className="w-full min-w-[790px] whitespace-nowrap text-xs">
        {period && <caption className="border-b border-line px-4 py-2 text-left text-ink-muted">Kỳ số dư {fmtDate(period)}</caption>}
        <thead>
          <tr className={TABLE_HEAD}>
            <th scope="col" className={`${TABLE_CELL} text-left`}>Số sổ / Số tài khoản</th>
            <th scope="col" className={`${TABLE_CELL} text-left`}>CIF KH</th>
            <th scope="col" className={`${TABLE_CELL} text-left`}>Khách hàng</th>
            <th scope="col" className={`${TABLE_CELL} text-left`}>Cán bộ quản lý</th>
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
                {book && onSelect ? <button type="button" aria-pressed={selected} className="text-accent hover:underline"
                  onClick={() => onSelect(book)}>{row.number}</button> : row.number}
                {row.coreNumber && row.coreNumber !== row.number && <div className="text-ink-muted">TCBS {row.coreNumber}</div>}
                {row.depositKind && <div className="text-xs font-normal text-ink-muted">{depositLabels[row.depositKind]}</div>}
                {book?.IsClosed && <div className="text-ink-muted">Đã tất toán</div>}
              </th>
              <td className={`${TABLE_CELL} tabular-nums`}>{row.cif || '—'}</td>
              <td className={TABLE_CELL}>{row.customerName || '—'}</td>
              <td className={TABLE_CELL}>
                {row.officerName}
                {row.officerCode && <div className="text-ink-muted tabular-nums">{row.officerCode}</div>}
              </td>
              <td className={TABLE_CELL}>{fmtDate(row.openDate)}</td>
              <LoanTrackingDateCell date={row.maturityDate} today={today} className={TABLE_CELL} highlight={!book?.IsClosed} />
              <td className={`${TABLE_CELL} text-right tabular-nums`}>{row.rate === null ? '—' : fmtRate(row.rate)}</td>
              <td className={`${TABLE_CELL} text-right tabular-nums`}>{row.balanceVnd === null
                ? book ? `${fmtNumber(book.Amount)} ${book.Currency}` : '—' : fmtNumber(row.balanceVnd)}</td>
            </tr>;
          })}
          <tr className="border-t border-line font-semibold">
            <th scope="row" colSpan={7} className={`${TABLE_CELL} text-left`}>Tổng còn hiệu lực</th>
            <td className={`${TABLE_CELL} text-right tabular-nums`}>{fmtNumber(total)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
