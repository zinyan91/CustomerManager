import { useRef, useState } from 'react';
import { Columns3, Eye, FileSpreadsheet, Pencil, Plus, RefreshCw, Save, Undo2, Users } from 'lucide-react';
import { useConfirm } from '../../context/ConfirmContext';
import type { BusinessResultController } from '../../hooks/useBusinessResultSheet';
import { addDiffColumn, addRow, addValueColumn, hiddenMainRowCount, periodColumns } from '../../lib/businessResult/sheet';
import { todayIso } from '../../lib/utils';
import { DateInput, dateToDisplay } from '../DateInput';
import { Button } from '../ui/Button';
import { Input, Select, controlClass } from '../ui/Field';
import { BusinessResultTable } from './BusinessResultTable';
import { BusinessResultEditorsPanel } from './BusinessResultEditorsPanel';
import { BusinessResultImport } from './BusinessResultImport';
import { BusinessResultColumnPicker } from './BusinessResultColumnPicker';
import { useBusinessResultColumnVisibility } from '../../hooks/useBusinessResultColumnVisibility';

interface Props {
  ctrl: BusinessResultController;
}

type Adding = null | 'value' | 'diff';

const savedAtText = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric',
  });

export function BusinessResultWorkspace({ ctrl }: Props) {
  const columns = useBusinessResultColumnVisibility();
  const sectionRef = useRef<HTMLElement>(null);
  const confirm = useConfirm();
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState<Adding>(null);
  const [showEditors, setShowEditors] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [label, setLabel] = useState('');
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
  const hiddenCount = hiddenMainRowCount(sheet);

  const openAdd = (kind: Adding) => {
    setAdding(kind);
    setLabel('');
    setDateIso(kind === 'value' ? todayIso() : '');
    const last = periods[periods.length - 1]?.id ?? '';
    setMinuend(last);
    setSubtrahend(periods[periods.length - 2]?.id ?? last);
  };
  const canConfirmAdd =
    adding === 'value' ? Boolean(dateIso.trim()) : Boolean(label.trim() && minuend && subtrahend);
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
    if (adding === 'diff' && minuend && subtrahend) ctrl.edit(s => addDiffColumn(s, name, minuend, subtrahend));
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

  return (
    <section ref={sectionRef} aria-label="Báo cáo nhanh kết quả kinh doanh" className="divide-y divide-line">
      <div data-workspace-panel className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-panel">
        <div className="min-w-0 space-y-0.5">
          {isEditing ? (
            <div className="grid gap-1.5 sm:grid-cols-3 w-full max-w-3xl">
              <Input aria-label="Tiêu đề bảng" value={sheet.title} onChange={e => ctrl.edit(s => ({ ...s, title: e.target.value }))} />
              <Input aria-label="Dòng mô tả" value={sheet.subtitle} onChange={e => ctrl.edit(s => ({ ...s, subtitle: e.target.value }))} />
              <Input aria-label="Đơn vị tính" value={sheet.unitNote} onChange={e => ctrl.edit(s => ({ ...s, unitNote: e.target.value }))} />
            </div>
          ) : (
            <>
              <h2 className="text-sm font-semibold text-ink">{sheet.title}</h2>
              <div className="text-[11px] text-ink-muted">
                {sheet.subtitle} · <span className="italic">{sheet.unitNote}</span>
                {' · '}
                {ctrl.neverSaved ? 'Bảng mẫu, chưa lưu lên hệ thống' : ctrl.savedAt ? `Lưu lúc ${savedAtText(ctrl.savedAt)}` : ''}
              </div>
            </>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <BusinessResultColumnPicker columns={sheet.columns} hidden={columns.hiddenColumns}
            onToggle={columns.toggleColumn} onShowAll={columns.showAllColumns} />
          {hiddenCount > 0 && (
            <label
              className="inline-flex items-center gap-1.5 text-xs text-ink-muted cursor-pointer select-none"
              title="Hiện các dòng đã đánh dấu Ẩn trên bảng và trong bản xuất Excel. Không đổi dữ liệu đã lưu."
            >
              <input type="checkbox" checked={ctrl.showHidden} onChange={e => ctrl.setShowHidden(e.target.checked)} className="accent-accent" />
              Hiện dòng đang ẩn ({hiddenCount})
            </label>
          )}
          {!ctrl.canEdit && (
            <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted"><Eye className="w-3.5 h-3.5" /> Chỉ xem</span>
          )}
          {ctrl.isAdmin && (
            <Button variant="ghost" size="sm" onClick={() => setShowEditors(v => !v)} leftIcon={<Users className="w-3.5 h-3.5" />} aria-expanded={showEditors}>
              Quyền sửa
            </Button>
          )}
          {ctrl.canEdit && !isEditing && (
            <Button variant="secondary" onClick={() => { setEditing(true); setAdding(null); }} leftIcon={<Pencil className="w-4 h-4" />}>
              Sửa bảng
            </Button>
          )}
          {ctrl.canEdit && (
            <Button variant="secondary" disabled={ctrl.saving || ctrl.loading} aria-expanded={showImport}
              onClick={() => setShowImport(value => !value)}>
              Nhập CSV/Excel
            </Button>
          )}
          {ctrl.canEdit && !isEditing && ctrl.neverSaved && (
            <Button loading={ctrl.saving} onClick={() => void handleSave()} leftIcon={<Save className="w-4 h-4" />}>
              Lưu
            </Button>
          )}
          {isEditing && (
            <>
              <Button variant="ghost" disabled={ctrl.saving} onClick={() => { ctrl.discard(); setEditing(false); setAdding(null); }} leftIcon={<Undo2 className="w-4 h-4" />}>
                Hủy
              </Button>
              <Button loading={ctrl.saving} onClick={() => void handleSave()} leftIcon={<Save className="w-4 h-4" />}>
                Lưu
              </Button>
            </>
          )}
          <Button variant="secondary" loading={ctrl.loading} disabled={ctrl.saving} onClick={() => void handleReload()} leftIcon={<RefreshCw className="w-4 h-4" />}>
            Làm mới
          </Button>
          <Button variant="secondary" onClick={ctrl.exportExcel} leftIcon={<FileSpreadsheet className="w-4 h-4" />}>Xuất Excel</Button>
        </div>
      </div>

      {showEditors && ctrl.isAdmin && <BusinessResultEditorsPanel editors={ctrl.editors} />}
      {showImport && ctrl.canEdit && (
        <BusinessResultImport sheet={sheet} onClose={() => setShowImport(false)} onApply={transform => {
          ctrl.edit(transform);
          setEditing(true);
          setAdding(null);
          setShowImport(false);
        }} />
      )}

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
                    <Input autoFocus value={label} onChange={e => setLabel(e.target.value)} placeholder="+/- tuần" />
                  </label>
                  <label className="space-y-1 w-48 sm:w-52">
                    <span className="block text-[11px] text-ink-muted">Từ mốc</span>
                    <Select value={subtrahend} onChange={e => setSubtrahend(e.target.value)}>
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
              <Button size="sm" type="submit" disabled={!canConfirmAdd}>Thêm</Button>
              <Button size="sm" type="button" variant="ghost" onClick={() => setAdding(null)}>Bỏ</Button>
            </form>
          )}
        </div>
      )}

      <BusinessResultTable sheet={sheet} editing={isEditing} showHidden={ctrl.showHidden && hiddenCount > 0}
        hiddenColumns={columns.hiddenColumns} onEdit={ctrl.edit} />
    </section>
  );
}
