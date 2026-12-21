import type { CSSProperties } from 'react';
import type { PortfolioCell, PortfolioColKind, PortfolioTable } from '../../lib/reports/loanPortfolioTables';
import { portfolioDisplayValue, PORTFOLIO_FROZEN_COLUMNS } from '../../lib/reports/loanPortfolioTables';
import type { PortfolioTone } from '../../lib/reports/portfolioTone';
import { fmtDecimals, fmtNumber } from '../../lib/utils';
import { ReportTableViewport } from './ReportTableViewport';

const FROZEN_WIDTHS_REM = [3.25, 6.5, 11];
const EXPORT_ONLY = new Set(['Thời hạn GNN', 'Thời hạn HĐTD', 'Hiệu lực định giá', 'Số ngày còn lại']);

const columnWidths = new Map([
  ['Phương thức vay', '5.5rem'],
  ['Số KUNN (GNN)', '6rem'],
  ['Loại TSBĐ', '6rem'],
]);

const TONE_CLASS: Record<PortfolioTone, string> = {
  pos: '',
  warn: 'bg-warn-soft text-warn font-semibold',
  neg: 'bg-neg-soft text-neg font-semibold',
};

const ALIGN: Record<PortfolioColKind, string> = {
  text: 'text-left',
  center: 'text-center',
  rate: 'text-center',
  money: 'text-right font-mono',
  amount: 'text-right font-mono',
};

function frozenStyle(index: number): CSSProperties | undefined {
  if (index >= PORTFOLIO_FROZEN_COLUMNS) return undefined;
  const left = FROZEN_WIDTHS_REM.slice(0, index).reduce((a, b) => a + b, 0);
  const width = `${FROZEN_WIDTHS_REM[index]}rem`;
  return { position: 'sticky', left: `${left}rem`, width, minWidth: width, maxWidth: width };
}

function cellText(kind: PortfolioColKind, value: string | number): string {
  if (typeof value !== 'number') return value;
  if (kind === 'money') return fmtNumber(value);
  if (kind === 'amount') return fmtDecimals(value, 2);
  return String(value);
}

const ROW_HOVER_BG = 'group-hover:bg-accent-soft';
const ROW_HOVER_EDGE =
  'group-hover:shadow-[inset_0_1px_0_var(--color-accent),inset_0_-1px_0_var(--color-accent)]';

const isFrozen = (index: number) => index < PORTFOLIO_FROZEN_COLUMNS;
const frozenEdge = (index: number) => (index === PORTFOLIO_FROZEN_COLUMNS - 1 ? 'border-r-2 border-r-line' : '');

interface Props {
  table: PortfolioTable;
}

export function LoanPortfolioTable({ table }: Props) {
  const visible = table.columns.map((col, i) => ({ col, i })).filter(({ col }) => !EXPORT_ONLY.has(col.header));
  const firstSum = visible.findIndex(({ col }) => col.sum);
  const labelSpan = firstSum > 0 ? firstSum : 1;

  const bodyCell = (cell: PortfolioCell, index: number) => {
    const rowSpan = isFrozen(index) ? cell.rowSpan : undefined;
    if (rowSpan === 0) return null;
    const merged = (rowSpan ?? 1) > 1;
    const { kind, header } = table.columns[index];
    const value = portfolioDisplayValue(header, cell.value);
    const frozen = isFrozen(index) ? `z-[1] ${frozenEdge(index)}` : '';
    const warning = cell.tone ? TONE_CLASS[cell.tone] : '';
    const background = warning || (isFrozen(index) ? 'bg-panel' : '');
    const hover = merged ? '' : `${warning ? '' : ROW_HOVER_BG} ${ROW_HOVER_EDGE}`;
    const wrap = kind === 'text' || kind === 'center' ? 'whitespace-normal [overflow-wrap:anywhere]' : 'whitespace-nowrap';
    return (
      <td rowSpan={rowSpan} key={index} style={frozenStyle(index)} className={`${ALIGN[kind]} ${wrap} ${frozen} ${background} ${hover}`}>
        {cellText(kind, value)}
      </td>
    );
  };

  return (
    <ReportTableViewport label="Bảng danh mục đang vay">
      <table className="table-fintech w-full text-xs max-sm:[&_tr>*]:!static [&_tbody_td]:!text-[13px] [&_tr>*]:!px-2">
        <thead>
          <tr>
            {visible.map(({ col, i }) => (
              <th
                key={i}
                scope="col"
                style={frozenStyle(i) ?? { minWidth: columnWidths.get(col.header) ?? `${Math.max(5, col.width * 0.46)}rem`, width: columnWidths.get(col.header) }}
                className={`${ALIGN[col.kind]} bg-panel-muted ${isFrozen(i) ? `z-30 ${frozenEdge(i)}` : ''}`}
              >
                <span className="inline-block whitespace-normal">{col.header}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.length === 0 ? (
            <tr>
              <td colSpan={visible.length} className="text-center text-ink-muted py-6">
                Không có khoản nào phù hợp bộ lọc.
              </td>
            </tr>
          ) : (
            table.rows.map((row, r) => <tr key={r} className="group">{visible.map(({ i }) => bodyCell(row[i], i))}</tr>)
          )}
          <tr className="font-bold">
            <td colSpan={labelSpan} style={{ position: 'sticky', left: 0 }} className="z-[1] bg-panel-muted text-center">
              TỔNG CỘNG
            </td>
            {visible.slice(labelSpan).map(({ col, i }) => {
              const total = table.totals[i];
              return (
                <td key={i} className={`bg-panel-muted ${ALIGN[col.kind]} whitespace-nowrap`}>
                  {total === null ? '' : cellText(col.kind, total)}
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>
    </ReportTableViewport>
  );
}
