import { ArrowUp } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import type { DebtCellTone, DebtColKind, DebtTable } from '../../lib/debtReport/tables';
import { debtCellRowSpan, debtCellTone, formatDebtCell, totalLabelSpan } from '../../lib/debtReport/tables';
import { fmtNumber } from '../../lib/utils';
import { ReportTableViewport } from './ReportTableViewport';

interface Props {
  table: DebtTable;
  label: string;
  emptyText: string;
  pageScroll?: boolean;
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
  count: 'w-[13%] whitespace-nowrap', percent: 'whitespace-nowrap',
};

/** Nhóm cao hơn: nền đỏ nhạt chữ đỏ; bổ sung trích lập: đỏ; dự phòng: cam; hoàn nhập: xanh. */
const TONE: Record<DebtCellTone, { cell: string; text: string }> = {
  higherGroup: { cell: 'bg-neg-soft debt-higher', text: 'text-neg font-bold' },
  addition: { cell: '', text: 'text-neg font-semibold' },
  provision: { cell: '', text: 'text-warn font-semibold' },
  release: { cell: '', text: 'text-pos font-semibold' },
};

const formatNumber = (n: number) => fmtNumber(n, '');

const GROUP_TONE: Record<number, string> = {
  1: 'text-g1 font-semibold',
  2: 'inline-block px-1.5 py-0.5 rounded bg-warn-soft text-g2 font-semibold',
  3: 'inline-block px-1.5 py-0.5 rounded bg-neg-soft text-g3 font-semibold',
  4: 'inline-block px-1.5 py-0.5 rounded bg-neg-soft text-g4 font-semibold',
  5: 'inline-block px-1.5 py-0.5 rounded bg-neg-soft text-g5 font-semibold',
};

function groupTone(v: unknown): string {
  if (typeof v !== 'number') return '';
  return GROUP_TONE[v] ?? (v >= 5 ? GROUP_TONE[5] : '');
}

function PageTableViewport({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className="min-w-0 overflow-x-auto bg-panel [&_td]:py-2! [&_td]:px-2! [&_th]:px-2! [&_th.w-20]:min-w-24 [&_td.w-20]:whitespace-nowrap">
      {children}
    </div>
  );
}

export function DebtTableView({ table, label, emptyText, onRowClick, rowLabel, pageScroll }: Props) {
  const Viewport = pageScroll ? PageTableViewport : ReportTableViewport;
  const width = (i: number) => pageScroll && table.columns[i].role === 'lender'
    ? 'min-w-36'
    : WIDTH[table.columns[i].kind];
  const span = totalLabelSpan(table);
  const stickyCol = table.columns.findIndex(c => c.kind === 'text');
  return (
    <Viewport label={label}>
      <table aria-label={label} className="table-fintech w-full text-xs">
        <thead>
          <tr>
            {table.columns.map((c, i) => (
              <th
                key={i}
                scope="col"
                className={`${ALIGN[c.kind]} ${width(i).replace('whitespace-nowrap', '')} bg-panel-muted whitespace-normal align-bottom ${
                  i === stickyCol ? 'sticky left-0 z-30 border-r border-line' : ''
                }`}
              >
                <span className={c.kind === 'count' || c.kind === 'code' ? 'inline-block whitespace-nowrap' : 'inline-block max-w-32 whitespace-normal'}>{c.header}</span>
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
                {...(onRowClick
                  ? {
                      tabIndex: 0,
                      'aria-label': rowLabel?.(r),
                      className: 'group cursor-pointer hover:bg-panel-muted/60 focus-visible:outline-2 focus-visible:outline-accent',
                      onClick: () => onRowClick(r),
                      onKeyDown: (e: KeyboardEvent) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onRowClick(r);
                        }
                      },
                    }
                  : { className: 'group' })}
              >
                {row.map((v, i) => {
                  const rowSpan = debtCellRowSpan(table, r, i);
                  if (!rowSpan) return null;
                  const kind = table.columns[i].kind;
                  const semantic = debtCellTone(table, row, i);
                  const cell = semantic ? TONE[semantic].cell : '';
                  // Màu chữ đặt trên span: .table-fintech tbody td cố định màu chữ của ô.
                  const isZero = (kind === 'money' || kind === 'count') && typeof v === 'number' && v === 0;
                  const text = semantic
                    ? TONE[semantic].text
                    : kind === 'group'
                      ? groupTone(v)
                      : isZero
                        ? 'text-ink-faint'
                        : kind === 'money' && typeof v === 'number' && v < 0
                          ? 'text-neg'
                          : '';
                  const mono = kind === 'money' || kind === 'code' || kind === 'count' || kind === 'percent' ? 'font-mono' : '';
                  const content = formatDebtCell(kind, v, formatNumber);
                  const sticky = i === stickyCol
                    ? `sticky left-0 z-[1] border-r border-line ${cell ? '' : 'bg-panel group-hover:bg-accent-soft'}`
                    : '';
                  return (
                    <td key={i} rowSpan={rowSpan > 1 ? rowSpan : undefined} className={`${ALIGN[kind]} ${width(i)} ${mono} ${cell} ${sticky}`}>
                      {semantic === 'higherGroup' && kind === 'group' && (
                        <ArrowUp aria-hidden="true" className="inline-block size-3.5 text-neg" strokeWidth={3} />
                      )}
                      {text ? <span className={text}>{content}</span> : content}
                    </td>
                  );
                })}
              </tr>
            ))
          )}
          <tr className="font-bold">
            <td
              colSpan={span}
              className={`bg-panel-muted text-center ${stickyCol >= 0 && stickyCol < span ? 'sticky left-0 z-[1] border-r border-line' : ''}`}
            >
              TỔNG CỘNG
            </td>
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
    </Viewport>
  );
}
