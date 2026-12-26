import { BusinessTrends } from './BusinessTrends';
import type { TrendRange } from '../../lib/businessResult/trends';
import { WorkspaceExport } from '../reports/WorkspaceExport';
import { resultOverview } from '../../lib/businessResult/resultOverview';
import { reportingSheet } from '../../lib/businessResult/reportedProfit';
import { createPortal } from 'react-dom';
import { ResultDatePicker } from './BusinessResultChanges';
import { comparisonDefaults, comparisonLabels, detailColumns, olderMonthIds, savedComparison, setComparison } from '../../lib/businessResult/comparison';
import { useRef, useState } from 'react';
import { Columns3, Eye, FileSpreadsheet, Pencil, Plus, RefreshCw, Save, Undo2, Users } from 'lucide-react';
import { useConfirm } from '../../context/ConfirmContext';
import type { BusinessResultController } from '../../hooks/useBusinessResultSheet';
import { addRow, addValueColumn, hiddenMainRowCount, periodColumns } from '../../lib/businessResult/sheet';
import { todayIso } from '../../lib/utils';
import { DateInput } from '../DateInput';
import { dateToDisplay } from '../../lib/dateInputFormat';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/Field';
import { controlClass } from '../ui/controlClass';
import { BusinessResultTable } from './BusinessResultTable';
import { BusinessResultEditorsPanel } from './BusinessResultEditorsPanel';
import { BusinessResultVisibilityPicker } from './BusinessResultVisibilityPicker';
import { useBusinessResultColumnVisibility } from '../../hooks/useBusinessResultColumnVisibility';

interface Props {
  ctrl: BusinessResultController;
  dashboard?: boolean;
  initialDate?: string;
  initialMetric?: string;
  actionsHost?: HTMLDivElement | null;
}

type Adding = null | 'value' | 'diff';

const savedAtText = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric',
  });

export function BusinessResultWorkspace({ ctrl, actionsHost, initialDate = '', initialMetric = '', dashboard = false }: Props) {
  const columnVisibility = useBusinessResultColumnVisibility();
  const sectionRef = useRef<HTMLElement>(null);
  const confirm = useConfirm();
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState<Adding>(null);
  const [showEditors, setShowEditors] = useState(false);
  const [label, setLabel] = useState<string>(comparisonLabels[0]);
  const [chartMode, setChartMode] = useState(Boolean(initialMetric));
  const [range, setRange] = useState<TrendRange>('week');
  const [cutoff, setCutoff] = useState(initialDate);
  const [dateIso, setDateIso] = useState('');
  const [minuend, setMinuend] = useState('');
  const [subtrahend, setSubtrahend] = useState('');

  if (ctrl.loading && !ctrl.sheet) return <div className="p-4 text-ink-muted">Đang tải bảng kết quả kinh doanh…</div>;
  if (ctrl.error || !ctrl.sheet) {
    return (
      <div className="p-4 space-y-2">
        <div role="alert" className="text-neg">{ctrl.error ?? 'Chưa tải được bảng.'}</div>
        <Button variant="secondary" onClick={() => void ctrl.reload()} leftIcon={<RefreshCw className="w-4 h-4" />}>Tải lại</Button>
      </div>
    );
  }

  const sheet = ctrl.sheet;
  const periods = periodColumns(sheet);
  const isEditing = editing && ctrl.canEdit;
  const view = dashboard || isEditing || ctrl.neverSaved ? null : resultOverview(sheet, cutoff, ctrl.showHidden);
  const charts = chartMode && !!view?.date;
  const selectDate = (date: string) => setCutoff(date === view?.dates.at(-1)?.date ? '' : date);
  const displayed = view?.sheet ?? (isEditing ? sheet : reportingSheet(sheet));
  const details = detailColumns(displayed, isEditing);
  const columns = columnVisibility(olderMonthIds(displayed));
  const hiddenCount = hiddenMainRowCount(sheet);

  const chooseComparison = (name: string) => {
    setLabel(name);
    const column = comparisonDefaults(sheet, name);
    setMinuend(column?.minuend ?? periods.at(-1)?.id ?? '');
    setSubtrahend(column?.subtrahend ?? periods.at(-2)?.id ?? '');
  };
  const openAdd = (kind: Adding) => {
    setAdding(kind);
    setDateIso(kind === 'value' ? todayIso() : '');
    if (kind === 'diff') chooseComparison(comparisonLabels.find(name => !savedComparison(sheet, name)) ?? comparisonLabels[0]);
  };
  const updating = adding === 'diff' && savedComparison(sheet, label);
  const canConfirmAdd =
    adding === 'value' ? Boolean(dateIso.trim()) : Boolean(minuend && subtrahend && minuend !== subtrahend);
  const confirmAdd = () => {
    if (adding === 'value') {
      const displayDate = dateToDisplay(dateIso, 'dd/mm/yyyy').trim();
      if (!displayDate) return;
      ctrl.edit(s => addValueColumn(s, displayDate));
      setAdding(null);
      return;
    }
    const name = label.trim();
    if (!name) return;
    if (adding === 'diff' && minuend && subtrahend) ctrl.edit(s => setComparison(s, name, minuend, subtrahend));
    setAdding(null);
  };
  const handleReload = async (force = false) => {
    if (!force && ctrl.dirty) {
      const ok = await confirm({
        title: 'Tải lại dữ liệu mới nhất',
        message: 'Bạn đang có thay đổi chưa lưu. Tải lại sẽ bỏ các thay đổi này và lấy bản mới nhất từ hệ thống.',
        confirmText: 'Tải lại',
        cancelText: 'Giữ lại',
        tone: 'danger',
      });
      if (!ok) return;
    }
    setEditing(false);
    setAdding(null);
    await ctrl.reload();
  };
  const handleSave = async () => {
    const invalid = sectionRef.current?.querySelector<HTMLElement>('[data-kqkd-table] [aria-invalid="true"]');
    if (invalid) {
      ctrl.reportValidationError?.('Có ô số liệu chưa đúng định dạng. Vui lòng kiểm tra ô viền đỏ trước khi lưu.');
      invalid.focus();
      return;
    }
    const ok = await ctrl.save();
    if (ok) {
      setEditing(false);
      setAdding(null);
    }
  };

  const savedText = ctrl.neverSaved ? 'Bảng mẫu, chưa lưu lên hệ thống' : ctrl.savedAt ? 'Lưu lúc ' + savedAtText(ctrl.savedAt) : null;
  const actions = (
    <div className="flex flex-wrap items-center gap-2">
      {!isEditing && savedText && <span className="text-xs text-ink-muted">{savedText}</span>}
      {!ctrl.canEdit && (
        <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted"><Eye className="w-3.5 h-3.5" /> Chỉ xem</span>
      )}
      {ctrl.isAdmin && (
        <Button variant="ghost" size="sm" onClick={() => setShowEditors(v => !v)} leftIcon={<Users className="w-3.5 h-3.5" />} aria-expanded={showEditors}>
          Quyền sửa
        </Button>
      )}
      {ctrl.canEdit && !isEditing && !charts && (
        <Button size="sm" variant="secondary" onClick={() => { setCutoff(''); setEditing(true); setAdding(null); }} leftIcon={<Pencil className="w-3.5 h-3.5" />}>
          Sửa bảng
        </Button>
      )}
      {ctrl.canEdit && !isEditing && ctrl.neverSaved && (
        <Button size="sm" loading={ctrl.saving} onClick={() => void handleSave()} leftIcon={<Save className="w-3.5 h-3.5" />}>
          Lưu
        </Button>
      )}
      {isEditing && (
        <>
          <Button size="sm" variant="ghost" disabled={ctrl.saving} onClick={() => { ctrl.discard(); setEditing(false); setAdding(null); }} leftIcon={<Undo2 className="w-3.5 h-3.5" />}>
            Hủy
          </Button>
          <Button size="sm" loading={ctrl.saving} onClick={() => void handleSave()} leftIcon={<Save className="w-3.5 h-3.5" />}>
            Lưu
          </Button>
        </>
      )}
      <span aria-hidden="true" className="h-4 w-px bg-line mx-0.5" />
      {view && <ResultDatePicker view={view} onDate={selectDate} />}
      {!charts && <BusinessResultVisibilityPicker columns={details} hidden={columns.hiddenColumns}
        onToggle={columns.toggleColumn} onShowAll={columns.showAllColumns}
        hiddenRowCount={hiddenCount} showHiddenRows={ctrl.showHidden} onShowHiddenRows={ctrl.setShowHidden} />}
      <Button size="sm" variant="secondary" loading={ctrl.loading} disabled={ctrl.saving} onClick={() => void handleReload()} leftIcon={<RefreshCw className="w-3.5 h-3.5" />}>
        Làm mới
      </Button>
      <WorkspaceExport id="kqkd" source={{ sheet, editing: isEditing, period: view?.date, trend: charts ? range : undefined, focus: initialMetric, showHidden: ctrl.showHidden }}>
<Button size="sm" variant="secondary" onClick={() => ctrl.exportExcel(displayed, columns.hiddenColumns, isEditing)} leftIcon={<FileSpreadsheet className="w-3.5 h-3.5" />}>Xuất Excel</Button>
</WorkspaceExport>
    </div>
  );

  return (
    <section ref={sectionRef} aria-label="Báo cáo nhanh kết quả kinh doanh" className="divide-y divide-line">
      {actionsHost ? createPortal(actions, actionsHost) : <div className="px-4 py-3">{actions}</div>}
      {isEditing && (
        <div className="grid px-4 py-3 gap-1.5 sm:grid-cols-3 w-full max-w-3xl">
          <Input aria-label="Tiêu đề bảng" value={sheet.title} onChange={e => ctrl.edit(s => ({ ...s, title: e.target.value }))} />
          <Input aria-label="Dòng mô tả" value={sheet.subtitle} onChange={e => ctrl.edit(s => ({ ...s, subtitle: e.target.value }))} />
          <Input aria-label="Đơn vị tính" value={sheet.unitNote} onChange={e => ctrl.edit(s => ({ ...s, unitNote: e.target.value }))} />
        </div>
      )}

      {showEditors && ctrl.isAdmin && <BusinessResultEditorsPanel editors={ctrl.editors} />}

      {ctrl.actionError && (
        <div role="alert" className="px-4 py-3 text-neg flex flex-wrap items-center gap-3">
          <span>{ctrl.actionError}</span>
          {ctrl.conflict && (
            <Button size="sm" variant="secondary" onClick={() => void handleReload(true)} leftIcon={<RefreshCw className="w-3.5 h-3.5" />}>Tải bản mới nhất</Button>
          )}
        </div>
      )}

      {isEditing && (
        <div className="workspace-toolbar flex flex-wrap items-end gap-2 px-4 py-2.5">
          <Button size="sm" variant="secondary" onClick={() => openAdd('value')} leftIcon={<Plus className="w-3.5 h-3.5" />}>Thêm cột số liệu</Button>
          <Button size="sm" variant="secondary" onClick={() => openAdd('diff')} leftIcon={<Columns3 className="w-3.5 h-3.5" />}>Thêm cột chênh lệch</Button>
          <Button size="sm" variant="secondary" onClick={() => ctrl.edit(s => addRow(s, null))} leftIcon={<Plus className="w-3.5 h-3.5" />}>Thêm dòng</Button>
          {adding && (
            <form
              className="flex flex-wrap items-end gap-2 ml-2"
              onSubmit={e => { e.preventDefault(); confirmAdd(); }}
            >
              {adding === 'value' ? (
                <div className="space-y-1 w-44">
                  <label htmlFor="kqkd-new-col-date" className="block text-[11px] text-ink-muted">Tên cột (mốc ngày)</label>
                  <DateInput
                    id="kqkd-new-col-date"
                    ariaLabel="Tên cột (mốc ngày)"
                    format="dd/mm/yyyy"
                    value={dateIso}
                    onChange={setDateIso}
                    className={controlClass()}
                  />
                </div>
              ) : (
                <>
                  <label className="space-y-1 w-44">
                    <span className="block text-[11px] text-ink-muted">Tên cột chênh lệch</span>
                    <Select value={label} onChange={e => chooseComparison(e.target.value)}>
                      {comparisonLabels.map(name => <option key={name} value={name}>{name}</option>)}
                    </Select>
                  </label>
                  <label className="space-y-1 w-48 sm:w-52">
                    <span className="block text-[11px] text-ink-muted">Từ mốc</span>
                    <Select value={subtrahend} onChange={e => setSubtrahend(e.target.value)}>
                      <option value="" disabled>Chọn mốc</option>
                      {periods.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                    </Select>
                  </label>
                  <label className="space-y-1 w-48 sm:w-52">
                    <span className="block text-[11px] text-ink-muted">Đến mốc</span>
                    <Select value={minuend} onChange={e => setMinuend(e.target.value)}>
                      {periods.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                    </Select>
                  </label>
                </>
              )}
              <Button size="sm" type="submit" disabled={!canConfirmAdd}>{updating ? 'Cập nhật' : 'Thêm'}</Button>
              <Button size="sm" type="button" variant="ghost" onClick={() => setAdding(null)}>Bỏ</Button>
            </form>
          )}
        </div>
      )}

      {view?.date && <div className="flex gap-1 px-4 pt-1 text-sm font-semibold">
        {[false, true].map(mode => <button key={String(mode)} type="button" aria-pressed={mode === charts}
          onClick={() => setChartMode(mode)}
          className="cursor-pointer border-b-2 border-transparent px-3 py-2.5 text-ink-muted hover:text-accent aria-pressed:border-accent aria-pressed:text-accent">
          {mode ? 'Biểu đồ biến động' : 'Bảng chi tiết'}
        </button>)}
      </div>}
      {charts && view ? <BusinessTrends view={view} range={range} focus={initialMetric} onRange={setRange} onDate={selectDate} /> :
      <BusinessResultTable sheet={displayed} editing={isEditing} showHidden={ctrl.showHidden && hiddenCount > 0}
        displayColumns={details} hiddenColumns={columns.hiddenColumns} allowRowVisibility onEdit={ctrl.edit} />}
    </section>
  );
}
