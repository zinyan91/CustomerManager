import type { useAiDisbursementImport } from '../../hooks/useAiDisbursementImport';
import { useChatReportExport } from '../../hooks/useChatReportExport';
import { disbursementTotals } from '../../lib/disbursementReport/summary';
import { disbursementPeriodLabel } from '../../lib/disbursementReport/periodLabel';
import { fmtMoney } from '../../lib/utils';
import type { DisbursementReport } from '../../types/disbursementReport';
import { Button } from '../ui/Button';
import { AiReportExportButtons } from './AiReportExportButtons';

export function AiDisbursementImportCard({ report, state, bundled }: {
  bundled?: boolean;
  report: DisbursementReport;
  state: ReturnType<typeof useAiDisbursementImport>;
}) {
  const { error, exportReport } = useChatReportExport();
  const totals = disbursementTotals(report.rows);
  const metrics = [['Dư nợ đầu kỳ', totals.openingBalance], ['Giải ngân', totals.disbursed],
    ['Thu nợ', totals.collected], ['Dư nợ cuối kỳ', totals.closingBalance]] as const;
  return (
    <section aria-label="Xem trước Thu nợ – Giải ngân" className="space-y-2 rounded-lg border border-line bg-surface p-3 text-sm">
      <h3 className="font-semibold text-ink">Thu nợ – Giải ngân · {disbursementPeriodLabel(report.period, report.fileName)}</h3>
      <p className="break-all text-xs text-ink-muted">{report.fileName}</p>
      <dl className="divide-y divide-line">
        {metrics.map(([label, value]) => <div key={label} className="flex justify-between gap-3 py-1.5">
          <dt>{label}</dt><dd className="text-right tabular-nums">{fmtMoney(value)}</dd>
        </div>)}
      </dl>
      {state.error?.period === report.period && <p role="alert" className="text-neg">{state.error.message}</p>}
      {state.saved.includes(report.period) && <p role="status" className="text-pos">Đã lưu vào báo cáo.</p>}
      <div className="flex flex-wrap items-center gap-2">
        {!bundled && !state.saved.includes(report.period) && (
          <Button size="sm" disabled={Boolean(state.saving)} loading={state.saving === report.period}
            onClick={() => void state.save(report.period)}>Lưu vào báo cáo</Button>
        )}
        <AiReportExportButtons error={error} disabled={!state.officerNames}
          onExport={format => exportReport({ disbursement: report, officerNames: state.officerNames ?? {} }, format)} />
      </div>
    </section>
  );
}
