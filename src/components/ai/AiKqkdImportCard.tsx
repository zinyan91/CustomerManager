import type { useAiKqkdImport } from '../../hooks/useAiKqkdImport';
import { useChatReportExport } from '../../hooks/useChatReportExport';
import { importDateLabel } from '../../lib/businessResult/importFiles';
import { IMPORT_METRICS } from '../../lib/businessResult/importPeriods';
import { Button } from '../ui/Button';
import { AiReportExportButtons } from './AiReportExportButtons';

const format = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 6 });

export function AiKqkdImportCard({ state }: { state: ReturnType<typeof useAiKqkdImport> }) {
  const { proposal } = state;
  const { error, exportReport } = useChatReportExport();
  if (!proposal) return null;
  return (
    <section aria-label="Xem trước số liệu KQKD" className="space-y-2 rounded-lg border border-line bg-surface p-3 text-sm">
      <h3 className="font-semibold text-ink">Kết quả kinh doanh</h3>
      {proposal.periods.map(({ day, filenames, preview }) => <div key={day} className="space-y-1.5 border-t border-line pt-2">
      <h4 className="font-medium text-ink">{importDateLabel(day)}</h4>
      <p className="break-all text-xs text-ink-muted">{filenames.join(', ')}</p>
      <dl className="divide-y divide-line">
        {(Object.entries(preview.values) as [keyof typeof IMPORT_METRICS, number][]).map(([key, value]) => (
          <div key={key} className="flex justify-between gap-3 py-1.5">
            <dt>{IMPORT_METRICS[key]}</dt>
            <dd className="text-right tabular-nums">{format.format(value)}{key === 'soKh' || key === 'the' ? '' : ' triệu đồng'}</dd>
          </div>
        ))}
      </dl>
      {preview.unknownCardPlans.length > 0 && <p className="text-warn">Chưa tính mã thẻ {preview.unknownCardPlans.join(', ')}.</p>}
      </div>)}
      {state.error && <p role="alert" className="text-neg">{state.error}</p>}
      {state.saved && <p role="status" className="text-pos">Đã lưu vào báo cáo.</p>}
      <div className="flex flex-wrap items-center gap-2">
        {!state.saved && state.canSave && (
          <Button size="sm" loading={state.saving} onClick={() => void state.save()}>Lưu vào báo cáo</Button>
        )}
        <AiReportExportButtons error={error} onExport={format => exportReport({ sheet: proposal.sheet }, format)} />
      </div>
    </section>
  );
}
