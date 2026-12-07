import type { KeyboardEvent } from 'react';
import type { DebtCellTone, DebtColKind, DebtTable } from '../../lib/debtReport/tables';
import { debtCellTone, formatDebtCell, totalLabelSpan } from '../../lib/debtReport/tables';
import { fmtNumber } from '../../lib/utils';

interface Props {
  table: DebtTable;
  label: string;
  emptyText: string;
  /** Bấm (hoặc Enter) vào một dòng; kèm nhãn đọc màn hình cho dòng đó. */
  onRowClick?: (rowIndex: number) => void;
  rowLabel?: (rowIndex: number) => string;
}

const ALIGN: Record<DebtColKind, string> = {
  index: 'text-center', code: 'text-center', text: 'text-left', group: 'text-center', money: 'text-right', date: 'text-center',
  count: 'text-right', percent: 'text-right',
};

const WIDTH: Record<DebtColKind, string> = {
  index: 'w-10', code: 'whitespace-nowrap', text: 'min-w-[12rem]', group: 'w-20', money: 'whitespace-nowrap', date: 'whitespace-nowrap',
  count: 'w-16 whitespace-nowrap', percent: 'whitespace-nowrap',
};

/** Nhóm cao hơn: nền đỏ nhạt chữ đỏ; bổ sung trích lập: đỏ; dự phòng: cam; hoàn nhập: xanh. */
const TONE: Record<DebtCellTone, { cell: string; text: string }> = {
  higherGroup: { cell: 'bg-neg-soft', text: 'text-neg font-semibold' },
  addition: { cell: '', text: 'text-neg font-semibold' },
  provision: { cell: '', text: 'text-warn font-semibold' },
  release: { cell: '', text: 'text-pos font-semibold' },
};

const formatNumber = (n: number) => fmtNumber(n, '');

/** Nhóm 2 trở lên tô cảnh báo; nhóm 3–5 (nợ xấu) tô đỏ. */
function groupTone(v: unknown): string {
  if (typeof v !== 'number') return '';
  if (v >= 3) return 'text-neg font-semibold';
  if (v === 2) return 'text-warn font-semibold';
  return '';
}

export function DebtTableView({ table, label, emptyText, onRowClick, rowLabel }: Props) {
  const span = totalLabelSpan(table);
  return (
    <div className="report-table-scroll bg-panel">
      <table aria-label={label} className="table-fintech w-full text-xs">
        <thead>
          <tr>
            {table.columns.map((c, i) => (
              <th key={i} scope="col" className={`${ALIGN[c.kind]} ${WIDTH[c.kind].replace('whitespace-nowrap', '')} bg-panel-muted whitespace-normal align-bottom`}>
                <span className="inline-block max-w-32 whitespace-normal">{c.header}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.length === 0 ? (
            <tr>
              <td colSpan={table.columns.length} className="text-center text-ink-muted py-6">{emptyText}</td>
            </tr>
          ) : (
            table.rows.map((row, r) => (
              <tr
                key={r}
                {...(onRowClick && {
                  tabIndex: 0,
                  'aria-label': rowLabel?.(r),
                  className: 'cursor-pointer hover:bg-panel-muted/60 focus-visible:outline-2 focus-visible:outline-accent',
                  onClick: () => onRowClick(r),
                  onKeyDown: (e: KeyboardEvent) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onRowClick(r);
                    }
                  },
                })}
              >
                {row.map((v, i) => {
                  const kind = table.columns[i].kind;
                  const semantic = debtCellTone(table, row, i);
                  const cell = semantic ? TONE[semantic].cell : '';
                  // Màu chữ đặt trên span: .table-fintech tbody td cố định màu chữ của ô.
                  const text = semantic ? TONE[semantic].text : kind === 'group' ? groupTone(v) : kind === 'money' && typeof v === 'number' && v < 0 ? 'text-neg' : '';
                  const mono = kind === 'money' || kind === 'code' || kind === 'count' || kind === 'percent' ? 'font-mono' : '';
                  const content = formatDebtCell(kind, v, formatNumber);
                  return (
                    <td key={i} className={`${ALIGN[kind]} ${WIDTH[kind]} ${mono} ${cell}`}>
                      {text ? <span className={text}>{content}</span> : content}
                    </td>
                  );
                })}
              </tr>
            ))
          )}
          <tr className="font-bold">
            <td colSpan={span} className="bg-panel-muted text-center">TỔNG CỘNG</td>
            {table.totals.slice(span).map((v, i) => {
              const kind = table.columns[span + i].kind;
              return (
                <td key={i} className={`bg-panel-muted ${ALIGN[kind]} font-mono whitespace-nowrap`}>
                  {typeof v === 'number' ? formatDebtCell(kind, v, formatNumber) : ''}
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
