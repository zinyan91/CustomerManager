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
  const incomeOnly = proposal.incomes.length > 0 && !proposal.periods.length;
  return (
    <section aria-label="Xem trước số liệu KQKD" className="space-y-2 rounded-lg border border-line bg-surface p-3 text-sm">
      <h3 className="font-semibold text-ink">{incomeOnly ? 'Thu nhập và chi phí' : 'Kết quả kinh doanh'}</h3>
      {proposal.incomes.map(r => <details key={r.day+r.code}>
        <summary className="cursor-pointer font-medium">Thu chi · {r.unit} ({r.code}) · {importDateLabel(r.day)} · {r.rows.length} dòng
          {proposal.replaced.some(old => old.code === r.code && old.day === r.day) && ' · Thay kỳ đã lưu'}
        </summary>
        <p>Lũy kế năm (đồng)</p>
        {r.rows.map((row,i) => <div key={i} className="flex justify-between gap-2 border-b border-line py-1">
          <span>{row.label}</span><span className="tabular-nums">{row.values[12] == null ? '—' : format.format(row.values[12])}</span>
        </div>)}
      </details>)}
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
        {!incomeOnly && <AiReportExportButtons error={error} onExport={format => exportReport({ sheet: proposal.sheet }, format)} />}
      </div>
    </section>
  );
}
