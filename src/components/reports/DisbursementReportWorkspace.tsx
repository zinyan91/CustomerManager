import { WorkspaceExport } from './WorkspaceExport';
import { useEffect, useState } from 'react';
import { FileSpreadsheet, FileText, Trash2 } from 'lucide-react';
import type { DisbursementReportController } from '../../hooks/useDisbursementReport';
import type { StoredDisbursementReport } from '../../lib/api/disbursementReportApi';
import { disbursementPeriodLabel } from '../../lib/disbursementReport/periodLabel';
import { DISBURSEMENT_FILTER_LABELS, type DisbursementFilter } from '../../lib/disbursementReport/summary';
import { fmtNumber } from '../../lib/utils';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Input, Select } from '../ui/Field';
import { KpiCard } from '../ui/KpiCard';
import { DebtTableView } from './DebtTableView';
import { filterChipClass, subTabClass, type ControlTone } from './segmentClass';

interface Props {
  ctrl: DisbursementReportController;
}

type View = 'list' | 'summary';

const FILTERS = Object.keys(DISBURSEMENT_FILTER_LABELS) as DisbursementFilter[];
const FILTER_TONES: Record<DisbursementFilter, ControlTone> = {
  all: 'accent',
  disbursed: 'pos',
  collected: 'warn',
  settled: 'accent',
};
const money = (n: number) => fmtNumber(n, '0');

function OfficerSelect({ ctrl }: Props) {
  return (
    <Select
      aria-label="Cán bộ quản lý"
      value={ctrl.officer ?? ''}
      onChange={e => ctrl.setOfficer(e.target.value || null)}
      className="w-full sm:w-64"
    >
      <option value="">Tất cả cán bộ</option>
      {ctrl.officerOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </Select>
  );
}

export function DisbursementReportWorkspace({ ctrl }: Props) {
  const [view, setView] = useState<View>('list');
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const { current, reports, loaded, load, totals } = ctrl;
  const cards = ctrl.cardTotals ?? totals;
  const { user, isAdmin } = useAuth();
  // Người đã nạp kỳ đó hoặc admin mới thấy nút xóa; RLS kiểm lại ở máy chủ.
  const canRemove = (r: StoredDisbursementReport) => isAdmin || (user?.id !== undefined && r.uploadedBy === user.id);

  // Tải các kỳ đã lưu khi tab mở lần đầu; đổi tab rồi quay lại không tải lại.
  useEffect(() => {
    if (!loaded) void load();
  }, [loaded, load]);

  return (
    <section aria-label="Thu nợ giải ngân" className="divide-y divide-line">
      <div data-workspace-panel className="flex flex-wrap items-end justify-between gap-3 px-4 py-3 bg-panel">
        <div className="flex flex-wrap items-end gap-2">
          {reports.length > 0 && (
            <div className="flex items-end gap-1.5">
              <label className="space-y-1 w-32">
                <span className="block text-[11px] text-ink-muted">Kỳ báo cáo</span>
                <Select value={ctrl.period ?? ''} onChange={e => ctrl.setPeriod(e.target.value)}>
                  {reports.map(r => <option key={r.period} value={r.period}>{disbursementPeriodLabel(r.period, r.fileName)}</option>)}
                </Select>
              </label>
              {current && canRemove(current) && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={ctrl.removing === current.period}
                  onClick={() => setConfirmRemove(current.period)}
                  aria-label={`Bỏ kỳ ${disbursementPeriodLabel(current.period, current.fileName)}`}
                  title={`Xóa kỳ ${disbursementPeriodLabel(current.period, current.fileName)}`}
                  className="h-[34px] text-ink-muted hover:text-neg"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              )}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <WorkspaceExport id="disbursement" source={{ period: current?.period, build: current ? ctrl.buildWorkbook : undefined }}>
<Button variant="secondary" disabled={!current} onClick={ctrl.exportPdf} leftIcon={<FileText className="w-4 h-4" />}>Xuất PDF</Button>
          <Button disabled={!current} onClick={ctrl.exportExcel} leftIcon={<FileSpreadsheet className="w-4 h-4" />}>Xuất Excel</Button>
</WorkspaceExport>
        </div>
      </div>

      {ctrl.loadError && (
        <div role="alert" className="px-4 py-2 text-neg flex flex-wrap items-center gap-3">
          <span>{ctrl.loadError}</span>
          <Button size="sm" variant="secondary" onClick={() => void load()}>Tải lại</Button>
        </div>
      )}
      {ctrl.actionError && <div role="alert" className="px-4 py-2 text-neg">{ctrl.actionError}</div>}

      {!current && ctrl.loading ? (
        <div role="status" className="p-4 text-ink-muted">Đang tải báo cáo thu nợ giải ngân đã lưu…</div>
      ) : !current || !cards ? (
        <div className="p-4 text-ink-muted">Chưa có báo cáo thu nợ giải ngân.</div>
      ) : (
        <>
          <div role="tablist" aria-label="Phần thu nợ giải ngân" className="flex flex-wrap items-center gap-1 px-4 border-b border-line bg-surface">
            <button type="button" role="tab" aria-selected={view === 'list'} onClick={() => setView('list')} className={subTabClass(view === 'list')}>
              Danh sách {disbursementPeriodLabel(current.period, current.fileName)}
            </button>
            <button type="button" role="tab" aria-selected={view === 'summary'} onClick={() => setView('summary')} className={subTabClass(view === 'summary')}>
              Tổng hợp
            </button>
          </div>
          {view === 'list' ? (
            <div role="tabpanel" aria-label="Danh sách khoản vay">
              <div className="flex flex-wrap items-center gap-3 px-4 py-2 bg-panel border-b border-line">
                <div role="group" aria-label="Loại biến động" className="flex items-center gap-1 rounded-[var(--r-control)] bg-surface p-1">
                  {FILTERS.map(f => (
                    <button key={f} type="button" aria-pressed={ctrl.filter === f} onClick={() => ctrl.setFilter(f)} className={filterChipClass(ctrl.filter === f, FILTER_TONES[f])}>
                      {DISBURSEMENT_FILTER_LABELS[f]}
                    </button>
                  ))}
                </div>
                <OfficerSelect ctrl={ctrl} />
                <Input
                  aria-label="Tìm khách hàng"
                  placeholder="Tìm mã hoặc tên khách hàng"
                  value={ctrl.query}
                  onChange={e => ctrl.setQuery(e.target.value)}
                  className="w-full sm:w-64"
                />
              </div>
              <DebtTableView table={ctrl.table} label={`Thu nợ giải ngân ${disbursementPeriodLabel(current.period, current.fileName)}`} emptyText="Không có khoản vay nào phù hợp bộ lọc." />
            </div>
          ) : (
            <div role="tabpanel" aria-label="Tổng hợp thu nợ giải ngân" className="divide-y divide-line">
              <div className="space-y-3 p-4 bg-surface">
                <OfficerSelect ctrl={ctrl} />
                <div role="group" aria-label="Số liệu tổng hợp" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
                  <KpiCard hue="debt" label="Dư nợ đầu kỳ" value={money(cards.openingBalance)} />
                  <KpiCard hue="pos" label="Giải ngân" value={money(cards.disbursed)} onClick={() => { ctrl.setFilter('disbursed'); setView('list'); }} />
                  <KpiCard hue="warn" label="Thu nợ" value={money(cards.collected)} onClick={() => { ctrl.setFilter('collected'); setView('list'); }} />
                  <KpiCard hue="accent" label="Tất toán" value={`${fmtNumber(cards.settledLoans, '0')} khoản`} onClick={() => { ctrl.setFilter('settled'); setView('list'); }} />
                  <KpiCard hue="accent" label="Dư nợ cuối kỳ" value={money(cards.closingBalance)} />
                </div>
              </div>
              {ctrl.officerTable && (
                <DebtTableView
                  table={ctrl.officerTable}
                  label={`Thu nợ giải ngân ${disbursementPeriodLabel(current.period, current.fileName)} theo cán bộ quản lý`}
                  emptyText="Không có dữ liệu."
                  onRowClick={i => {
                    ctrl.setOfficer(ctrl.officerSummary[i].officerCode);
                    ctrl.setFilter('all');
                    setView('list');
                  }}
                  rowLabel={i => `Xem khoản vay của ${ctrl.officerOptions[i].label}`}
                />
              )}
            </div>
          )}
        </>
      )}
      <ConfirmDialog
        open={confirmRemove !== null}
        tone="danger"
        title="Xóa kỳ thu nợ giải ngân"
        message={confirmRemove ? `Xóa báo cáo thu nợ giải ngân ${disbursementPeriodLabel(confirmRemove)} khỏi hệ thống? Mọi người sẽ không còn thấy kỳ này; muốn xem lại phải nạp lại file.` : ''}
        confirmText="Xóa"
        onCancel={() => setConfirmRemove(null)}
        onConfirm={() => {
          const target = confirmRemove;
          setConfirmRemove(null);
          if (target) void ctrl.removeReport(target);
        }}
      />
    </section>
  );
}
