import { WorkspaceExport } from '../reports/WorkspaceExport';
import { buildLoanPortfolioWorkbook } from '../../lib/reports/loanPortfolioWorkbook';
import { FileSpreadsheet, RefreshCw } from 'lucide-react';
import type { LoanPortfolioController } from '../../hooks/useLoanPortfolio';
import { DEBT_GROUP_FILTER_LABELS, type DebtGroupFilter } from '../../lib/reports/debtGroup';
import { Button } from '../ui/Button';
import { LoanPortfolioTable } from './LoanPortfolioTable';
import { filterChipClass, subTabClass, type ControlTone } from './segmentClass';

interface Props {
  ctrl: LoanPortfolioController;
}

const FILTERS = Object.keys(DEBT_GROUP_FILTER_LABELS) as DebtGroupFilter[];
const FILTER_TONES: Record<DebtGroupFilter, ControlTone> = {
  all: 'accent',
  group1: 'pos',
  group2to5: 'neg',
};

export function LoanPortfolioWorkspace({ ctrl }: Props) {
  const { tables, table } = ctrl;

  return (
    <section aria-label="Danh mục đang vay" className="divide-y divide-line">
      <div data-workspace-panel className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-panel">
        <div role="group" aria-label="Nhóm nợ" className="flex items-center gap-1 rounded-[var(--r-control)] bg-surface p-1">
          {FILTERS.map(f => (
            <button key={f} type="button" aria-pressed={ctrl.filter === f} onClick={() => ctrl.setFilter(f)} className={filterChipClass(ctrl.filter === f, FILTER_TONES[f])}>
              {DEBT_GROUP_FILTER_LABELS[f]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            disabled={ctrl.loading}
            onClick={() => void ctrl.reload()}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            Làm mới
          </Button>
          <WorkspaceExport id="loans" source={{ build: tables && !ctrl.loading && !ctrl.error ? () => buildLoanPortfolioWorkbook(tables) : undefined }}>
<Button
            loading={ctrl.loading}
            disabled={Boolean(ctrl.error || !tables)}
            onClick={ctrl.exportExcel}
            leftIcon={<FileSpreadsheet className="w-4 h-4" />}
          >
            Xuất Excel
          </Button>
</WorkspaceExport>
        </div>
      </div>

      {ctrl.error && <div role="alert" className="p-4 text-neg">{ctrl.error}</div>}
      {ctrl.actionError && <div role="alert" className="p-4 text-neg">{ctrl.actionError}</div>}

      {tables && table && (
        <>
          <div role="tablist" aria-label="Sheet" className="flex flex-wrap items-center gap-1 px-4 border-b border-line bg-surface">
            {tables.map(t => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={t.id === table.id}
                onClick={() => ctrl.setTableId(t.id)}
                className={subTabClass(t.id === table.id)}
              >
                {t.title} <span className="font-mono">({t.rows.length})</span>
              </button>
            ))}
          </div>
          <div role="tabpanel" aria-label={table.title}>
            <LoanPortfolioTable table={table} />
          </div>
        </>
      )}
      {!tables && ctrl.loading && <div role="status" className="p-4 text-ink-muted">Đang tải danh mục…</div>}
    </section>
  );
}
