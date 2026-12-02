import type { DebtColKind, DebtTable } from '../../lib/debtReport/tables';
import { formatDebtCell, totalLabelSpan } from '../../lib/debtReport/tables';
import { fmtNumber } from '../../lib/utils';

interface Props {
  table: DebtTable;
  label: string;
  emptyText: string;
}

const ALIGN: Record<DebtColKind, string> = {
  index: 'text-center', code: 'text-center', text: 'text-left', group: 'text-center', money: 'text-right', date: 'text-center',
};

const WIDTH: Record<DebtColKind, string> = {
  index: 'w-10', code: 'whitespace-nowrap', text: 'min-w-[12rem]', group: 'w-20', money: 'whitespace-nowrap', date: 'whitespace-nowrap',
};

const formatNumber = (n: number) => fmtNumber(n, '');

/** Nhóm 2 trở lên tô cảnh báo; nhóm 3–5 (nợ xấu) tô đỏ. */
function groupTone(v: unknown): string {
  if (typeof v !== 'number') return '';
  if (v >= 3) return 'text-neg font-semibold';
  if (v === 2) return 'text-warn font-semibold';
  return '';
}

export function DebtTableView({ table, label, emptyText }: Props) {
  const span = totalLabelSpan(table);
  return (
    <div className="report-table-scroll bg-panel">
      <table aria-label={label} className="table-fintech w-full text-xs">
        <thead>
          <tr>
            {table.columns.map((c, i) => (
              <th key={i} className={`${ALIGN[c.kind]} ${WIDTH[c.kind]} bg-panel-muted whitespace-normal align-bottom`}>{c.header}</th>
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
              <tr key={r}>
                {row.map((v, i) => {
                  const kind = table.columns[i].kind;
                  const tone = kind === 'group' ? groupTone(v) : kind === 'money' && typeof v === 'number' && v < 0 ? 'text-neg' : '';
                  const mono = kind === 'money' || kind === 'code' ? 'font-mono' : '';
                  return (
                    <td key={i} className={`${ALIGN[kind]} ${WIDTH[kind]} ${mono} ${tone}`}>
                      {formatDebtCell(kind, v, formatNumber)}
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
