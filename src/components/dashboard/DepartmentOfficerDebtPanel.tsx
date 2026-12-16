import type { DepartmentOfficerDebt } from '../../lib/dashboard/departmentMetrics';
import { PANEL } from '../../lib/uiClasses';
import { DebtReportMetadata } from './DebtReportMetadata';
import { EmptyState, ErrorState, LoadingState } from '../ui/FeedbackStates';

const allColumns = [
  { key: 'group1', label: 'Nhóm 1', colorClass: 'text-g1' },
  { key: 'group2', label: 'Nhóm 2', colorClass: 'text-g2' },
  { key: 'group3', label: 'Nhóm 3', colorClass: 'text-g3' },
  { key: 'group4', label: 'Nhóm 4', colorClass: 'text-g4' },
  { key: 'group5', label: 'Nhóm 5', colorClass: 'text-g5' },
  { key: 'unclassified', label: 'Chưa phân nhóm', colorClass: 'text-ink-muted' },
  { key: 'total', label: 'Tổng', colorClass: 'font-semibold text-accent' },
] as const;

interface Props {
  data: DepartmentOfficerDebt | null;
  period?: string;
  loading: boolean;
  error: string;
  onReload?: () => void;
  formatMoney: (amount: number) => string;
}

export function DepartmentOfficerDebtPanel({ data, period, loading, error, formatMoney }: Props) {
  const columns = allColumns.filter(column => column.key !== 'unclassified' || data?.totals.unclassified !== undefined);
  return (
    <section aria-labelledby="department-officer-debt" className={`${PANEL} border-t-2 border-t-kpi-cust min-w-0 overflow-hidden`}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
        <div className="space-y-1">
          <h2 id="department-officer-debt" className="text-sm font-semibold">Quy mô dư nợ theo nhân sự</h2>
          <DebtReportMetadata period={period} />
        </div>
      </header>
      {loading ? <LoadingState size="sm" /> : error ? <ErrorState message={error} /> :
        !data?.rows.length ? <EmptyState title="Chưa có số liệu dư nợ" /> : (
          <div className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
            tabIndex={0} role="region" aria-labelledby="department-officer-debt">
            <table className="w-full text-sm tabular-nums">
              <caption className="sr-only">Dư nợ theo nhân sự, đơn vị đồng</caption>
              <thead className="bg-panel-muted text-ink-muted">
                <tr>
                  <th scope="col" className="sticky left-0 bg-panel-muted px-4 py-2.5 text-left font-semibold">Nhân sự</th>
                  {columns.map(({ key, label }) => (
                    <th key={key} scope="col" className="whitespace-nowrap px-4 py-2.5 text-right font-semibold">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map(row => (
                  <tr key={row.code} className="group border-t border-line hover:bg-surface">
                    <th scope="row" className="sticky left-0 min-w-28 bg-panel px-4 py-2.5 text-left font-medium group-hover:bg-surface">{row.name}</th>
                    {columns.map(({ key, colorClass }) => {
                      const val = row[key] ?? 0;
                      const isZeroGroup = key !== 'total' && val === 0;
                      return (
                        <td key={key} className="whitespace-nowrap px-4 py-2.5 text-right">
                          <span className={isZeroGroup ? 'text-ink-faint' : colorClass}>
                            {isZeroGroup ? '–' : formatMoney(val)}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-line bg-panel-muted font-semibold">
                <tr>
                  <th scope="row" className="sticky left-0 whitespace-nowrap bg-panel-muted px-4 py-2.5 text-left">TỔNG CỘNG</th>
                  {columns.map(({ key, colorClass }) => {
                    const val = data.totals[key] ?? 0;
                    const isZeroGroup = key !== 'total' && val === 0;
                    return (
                      <td key={key} className="whitespace-nowrap px-4 py-2.5 text-right">
                        <span className={isZeroGroup ? 'text-ink-faint' : colorClass}>
                          {isZeroGroup ? '–' : formatMoney(val)}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            </table>
          </div>
        )}
    </section>
  );
}
