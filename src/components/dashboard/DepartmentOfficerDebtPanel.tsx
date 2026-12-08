import { RefreshCw } from 'lucide-react';
import type { DepartmentOfficerDebt } from '../../lib/dashboard/departmentMetrics';
import { PANEL } from '../../lib/uiClasses';
import { DebtReportMetadata } from './DebtReportMetadata';
import { Button } from '../ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../ui/FeedbackStates';

const columns = [
  { key: 'group1', label: 'Nhóm 1' },
  { key: 'group2', label: 'Nhóm 2' },
  { key: 'group3', label: 'Nhóm 3' },
  { key: 'group4', label: 'Nhóm 4' },
  { key: 'group5', label: 'Nhóm 5' },
  { key: 'total', label: 'Tổng' },
] as const;

interface Props {
  data: DepartmentOfficerDebt | null;
  period?: string;
  loading: boolean;
  error: string;
  onReload: () => void;
  formatMoney: (amount: number) => string;
}

export function DepartmentOfficerDebtPanel({ data, period, loading, error, onReload, formatMoney }: Props) {
  return (
    <section aria-labelledby="department-officer-debt" className={`${PANEL} min-w-0 overflow-hidden`}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
        <div className="space-y-1">
          <h2 id="department-officer-debt" className="text-sm font-semibold">Quy mô dư nợ theo nhân sự</h2>
          <DebtReportMetadata period={period} />
        </div>
        <Button size="sm" variant="secondary" onClick={onReload} disabled={loading}
          leftIcon={<RefreshCw size={14} aria-hidden="true" />}>Làm mới</Button>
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
                    {columns.map(({ key }) => (
                      <td key={key} className="whitespace-nowrap px-4 py-2.5 text-right">{formatMoney(row[key])}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-line bg-panel-muted font-semibold">
                <tr>
                  <th scope="row" className="sticky left-0 whitespace-nowrap bg-panel-muted px-4 py-2.5 text-left">TỔNG CỘNG</th>
                  {columns.map(({ key }) => (
                    <td key={key} className="whitespace-nowrap px-4 py-2.5 text-right">{formatMoney(data.totals[key])}</td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        )}
    </section>
  );
}
