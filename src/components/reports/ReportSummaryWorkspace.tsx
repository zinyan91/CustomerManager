import { FileSpreadsheet, Loader2 } from 'lucide-react';
import type { useReportCenterController } from '../../hooks/useReportCenterController';
import { REPORTS } from '../../lib/reports/registry';
import { DUE_BUCKET_LABELS, type DueBucketFilter } from '../../lib/reports/dueBucket';
import { Button } from '../ui/Button';
import { Select } from '../ui/Field';

interface Props {
  ctrl: ReturnType<typeof useReportCenterController>;
}

export function ReportSummaryWorkspace({ ctrl }: Props) {
  const allSelected = ctrl.selected.length === REPORTS.length;

  return (
    <section aria-label="Báo cáo danh mục và tổng hợp" className="divide-y divide-line">
      <div className="workspace-toolbar flex flex-wrap items-end justify-between gap-3 px-4 py-3">
        <Button variant="secondary" onClick={allSelected ? ctrl.clearSelection : ctrl.selectAll}>
          {allSelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
        </Button>

        <label className="space-y-1 w-52">
          <span className="block text-xs font-medium text-ink-muted">Kỳ hạn</span>
          <Select value={ctrl.filter} onChange={e => ctrl.setFilter(e.target.value as DueBucketFilter)}>
            <option value="all">Tất cả</option>
            {(['overdue', 'due', 'upcoming'] as const).map(value => (
              <option key={value} value={value}>
                {DUE_BUCKET_LABELS[value]}
              </option>
            ))}
          </Select>
        </label>
      </div>

      <ul className="divide-y divide-line px-4">
        {REPORTS.map(report => (
          <li key={report.id}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 px-2 py-2 text-xs font-semibold text-ink hover:bg-surface">
              <input type="checkbox" checked={ctrl.selected.includes(report.id)} onChange={() => ctrl.toggle(report.id)}
                className="size-4 shrink-0 cursor-pointer accent-accent" />
              {report.name}
            </label>
          </li>
        ))}
      </ul>

      {ctrl.error && (
        <div role="alert" className="p-4 text-neg">
          {ctrl.error}
        </div>
      )}

      <div
        data-workspace-panel
        className="px-4 py-3.5 bg-surface flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <span>
            Đã chọn <strong className="tabular-nums text-ink">{ctrl.selected.length}</strong> / {REPORTS.length} báo cáo
          </span>
        </div>
        <Button
          disabled={!ctrl.selected.length || ctrl.exporting}
          onClick={() => void ctrl.exportSelected()}
          leftIcon={
            ctrl.exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />
          }
        >
          {ctrl.exporting ? 'Đang xuất' : 'Xuất Excel'}
        </Button>
      </div>
    </section>
  );
}
