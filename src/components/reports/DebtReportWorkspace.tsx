import { WorkspaceExport } from './WorkspaceExport';
import { useEffect, useRef, useState } from 'react';
import { FileSpreadsheet, FileText, Trash2, Upload } from 'lucide-react';
import type { DebtReportController } from '../../hooks/useDebtReport';
import { DEBT_ROW_FILTER_LABELS, periodLabel, type DebtRowFilter } from '../../lib/debtReport/transitions';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { useAuth } from '../../context/AuthContext';
import type { StoredDebtReport } from '../../lib/api/debtReportApi';
import { Input, Select } from '../ui/Field';
import { DebtTableView } from './DebtTableView';
import { DebtGroupedPanel } from './DebtGroupedPanel';
import { DebtGroupSharesStrip } from './DebtGroupSharesStrip';
import { DebtTransitionPanel } from './DebtTransitionPanel';
import { filterChipClass, subTabClass, type ControlTone } from './segmentClass';

interface Props {
  ctrl: DebtReportController;
  requestedPeriod?: string | null;
}

type View = 'list' | 'grouped' | 'transitions';

const ROW_FILTERS = Object.keys(DEBT_ROW_FILTER_LABELS) as DebtRowFilter[];
const ROW_FILTER_TONES: Record<DebtRowFilter, ControlTone> = {
  all: 'accent',
  group1: 'pos',
  group2to5: 'neg',
};

export function DebtReportWorkspace({ ctrl, requestedPeriod }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<View>('list');
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const { current, reports, loaded, load, setPeriod } = ctrl;
  const [appliedPeriod, setAppliedPeriod] = useState<string | null>(null);
  const { user, isAdmin } = useAuth();
  // Người đã nạp kỳ đó hoặc admin mới thấy nút xóa; RLS kiểm lại ở máy chủ.
  const canRemove = (r: StoredDebtReport) => isAdmin || (user?.id !== undefined && r.uploadedBy === user.id);

  // Tải các kỳ đã lưu khi tab mở lần đầu; đổi tab rồi quay lại không tải lại.
  useEffect(() => {
    if (!loaded) void load();
  }, [loaded, load]);

  useEffect(() => {
    if (requestedPeriod && requestedPeriod !== appliedPeriod && reports.some(report => report.period === requestedPeriod)) {
      setPeriod(requestedPeriod);
      setAppliedPeriod(requestedPeriod);
    }
  }, [requestedPeriod, appliedPeriod, reports, setPeriod]);

  return (
    <section aria-label="Báo cáo nợ" className="divide-y divide-line">
      <div data-workspace-panel className="flex flex-wrap items-end justify-between gap-3 px-4 py-3 bg-panel">
        <div className="flex flex-wrap items-end gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls"
            multiple
            hidden
            aria-label="Chọn file báo cáo nợ"
            onChange={e => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = '';
              void ctrl.importFiles(files);
            }}
          />
          <Button variant="secondary" loading={ctrl.importing} onClick={() => fileRef.current?.click()} leftIcon={<Upload className="w-4 h-4" />}>
            Nạp file Excel
          </Button>
          {reports.length > 0 && (
            <>
              <div className="flex items-end gap-1.5">
                <label className="space-y-1 w-32">
                  <span className="block text-[11px] text-ink-muted">Kỳ báo cáo</span>
                  <Select value={ctrl.period ?? ''} onChange={e => ctrl.setPeriod(e.target.value)}>
                    {reports.map(r => <option key={r.period} value={r.period}>{periodLabel(r.period)}</option>)}
                  </Select>
                </label>
                {current && canRemove(current) && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={ctrl.removing === current.period}
                    onClick={() => setConfirmRemove(current.period)}
                    aria-label={`Bỏ kỳ ${periodLabel(current.period)}`}
                    title={`Xóa kỳ ${periodLabel(current.period)}`}
                    className="h-[34px] text-ink-muted hover:text-neg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
              </div>
              <label className="space-y-1 w-36">
                <span className="block text-[11px] text-ink-muted">So với kỳ</span>
                <Select value={ctrl.comparePeriod ?? ''} onChange={e => ctrl.setComparePeriod(e.target.value || null)}>
                  <option value="">Không so sánh</option>
                  {reports.filter(r => r.period !== ctrl.period).map(r => (
                    <option key={r.period} value={r.period}>{periodLabel(r.period)}</option>
                  ))}
                </Select>
              </label>
            </>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <WorkspaceExport id="debt" source={{ period: current?.period, build: current && !ctrl.assetsLoading ? ctrl.buildWorkbook : undefined }}>
<Button variant="secondary" disabled={!current || ctrl.assetsLoading} onClick={ctrl.exportPdf} leftIcon={<FileText className="w-4 h-4" />}>Xuất PDF</Button>
          <Button disabled={!current || ctrl.assetsLoading} onClick={ctrl.exportExcel} leftIcon={<FileSpreadsheet className="w-4 h-4" />}>Xuất Excel</Button>
</WorkspaceExport>
        </div>
      </div>

      {ctrl.loadError && (
        <div role="alert" className="px-4 py-2 text-neg flex flex-wrap items-center gap-3">
          <span>{ctrl.loadError}</span>
          <Button size="sm" variant="secondary" onClick={() => void load()}>Tải lại</Button>
        </div>
      )}
      {ctrl.importErrors.map((msg, i) => <div key={i} role="alert" className="px-4 py-2 text-neg">{msg}</div>)}
      {ctrl.assetError && <div role="alert" className="px-4 py-2 text-neg">{ctrl.assetError}</div>}
      {ctrl.actionError && <div role="alert" className="px-4 py-2 text-neg">{ctrl.actionError}</div>}

      {!current && ctrl.loading ? (
        <div role="status" className="p-4 text-ink-muted">Đang tải báo cáo nợ đã lưu…</div>
      ) : !current ? (
        <div className="p-4 text-ink-muted">
          Chưa có báo cáo nợ. Nạp file Excel của các tháng để xem.
        </div>
      ) : (
        <>
          {ctrl.groupShares && <DebtGroupSharesStrip shares={ctrl.groupShares} />}
          <div role="tablist" aria-label="Phần báo cáo nợ" className="flex flex-wrap items-center gap-1 px-4 border-b border-line bg-surface">
            <button type="button" role="tab" aria-selected={view === 'list'} onClick={() => setView('list')} className={subTabClass(view === 'list')}>
              Danh sách nợ {periodLabel(current.period)}
            </button>
            <button type="button" role="tab" aria-selected={view === 'grouped'} onClick={() => setView('grouped')} className={subTabClass(view === 'grouped')}>
              Nợ nhóm 2–5
            </button>
            <button type="button" role="tab" aria-selected={view === 'transitions'} onClick={() => setView('transitions')} className={subTabClass(view === 'transitions')}>
              Chuyển nhóm nợ
            </button>
          </div>
          {view === 'list' ? (
            <div role="tabpanel" aria-label="Danh sách nợ">
              <div className="flex flex-wrap items-center gap-3 px-4 py-2 bg-panel border-b border-line">
                <div role="group" aria-label="Nhóm nợ" className="flex items-center gap-1 rounded-[var(--r-control)] bg-surface p-1">
                  {ROW_FILTERS.map(f => (
                    <button key={f} type="button" aria-pressed={ctrl.filter === f} onClick={() => ctrl.setFilter(f)} className={filterChipClass(ctrl.filter === f, ROW_FILTER_TONES[f])}>
                      {DEBT_ROW_FILTER_LABELS[f]}
                    </button>
                  ))}
                </div>
                <Input
                  aria-label="Tìm khách hàng"
                  placeholder="Tìm mã hoặc tên khách hàng"
                  value={ctrl.query}
                  onChange={e => ctrl.setQuery(e.target.value)}
                  className="w-full sm:w-64"
                />
              </div>
              <DebtTableView pageScroll table={ctrl.table} label={`Báo cáo nợ ${periodLabel(current.period)}`} emptyText="Không có khách hàng nào phù hợp bộ lọc." />
            </div>
          ) : view === 'grouped' ? (
            <div role="tabpanel" aria-label="Nợ nhóm 2–5">
              <DebtGroupedPanel ctrl={ctrl} />
            </div>
          ) : (
            <div role="tabpanel" aria-label="Chuyển nhóm nợ">
              <DebtTransitionPanel ctrl={ctrl} />
            </div>
          )}
        </>
      )}
      <ConfirmDialog
        open={confirmRemove !== null}
        tone="danger"
        title="Xóa kỳ báo cáo nợ"
        message={confirmRemove ? `Xóa báo cáo nợ ${periodLabel(confirmRemove)} khỏi hệ thống? Mọi người sẽ không còn thấy kỳ này; muốn xem lại phải nạp lại file.` : ''}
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
