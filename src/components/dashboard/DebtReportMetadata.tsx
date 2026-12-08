import { fmtDate } from '../../lib/utils';

export function DebtReportMetadata({ period }: { period?: string }) {
  return <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs text-ink-muted">
    {period && <span>Kỳ báo cáo <time className="tabular-nums" dateTime={period}>{fmtDate(period)}</time></span>}
    <span>Đơn vị tính (đồng)</span>
  </div>;
}
