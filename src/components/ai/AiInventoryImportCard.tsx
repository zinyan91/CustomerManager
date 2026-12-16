import { useId } from 'react';
import type { useAiInventoryImport } from '../../hooks/useAiInventoryImport';

const numberFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 12 });
const display = (value: string, type?: string) => type === 'number' ? numberFormat.format(Number(value)) : value;

export function AiInventoryImportCard({ state }: { state: ReturnType<typeof useAiInventoryImport> }) {
  const listId = useId();
  const { preview, group, groups, plan, saving, result } = state;
  if (!preview) return null;
  const added = plan.changes.filter(p => p.mode === 'create').length;
  const errors = result?.errors ?? plan.errors;
  return (
    <section className="min-w-0 space-y-3 rounded-lg border border-line bg-panel p-3 text-sm text-ink">
      <h3 className="font-semibold break-words">Hàng tồn kho · {preview.filename}</h3>
      {preview.rows.some(row => !row.nhomHang) && (
        <label className="block">
          Nhóm hàng cho dòng thiếu nhóm
          <input list={listId} value={group} disabled={saving || !!result} onChange={e => state.setGroup(e.target.value)}
            className="mt-1 w-full rounded border border-line bg-surface p-2" />
          <datalist id={listId}>{groups.map(name => <option key={name} value={name} />)}</datalist>
        </label>
      )}
      <div>Thêm mới {added} · Cập nhật {plan.changes.length - added} · Không đổi {plan.unchanged}</div>
      {!!errors.length && <div role="alert" className="max-h-32 overflow-auto text-neg">
        {errors.map((message, i) => <div key={i}>{message}</div>)}
      </div>}
      <div className="max-h-72 space-y-2 overflow-auto">
        {plan.changes.map(p => (
          <div key={p.id} className="border-b border-line pb-2 break-words">
            <div className="font-medium">{p.title} · {String(p.payload.Name)}</div>
            <div className="flex flex-wrap gap-x-3 tabular-nums">
              {p.fields.filter(f => !['Code', 'CategoryName', 'Name'].includes(f.key) && f.previousValue !== f.value)
                .map(f => <span key={f.key}>
                  {f.label} {f.previousValue !== undefined && display(f.previousValue, f.inputType) + ' → '}{display(f.value, f.inputType)}
                </span>)}
            </div>
          </div>
        ))}
      </div>
      {result && <div role="status">Đã lưu {result.saved.size}/{plan.changes.length} mặt hàng</div>}
      <div className="flex flex-wrap gap-2">
        {!result && <button type="button" disabled={saving || !!errors.length || !plan.changes.length}
          className="rounded bg-accent px-3 py-2 font-medium text-surface disabled:opacity-50" onClick={() => void state.confirm()}>
          {saving ? 'Đang lưu…' : 'Xác nhận lưu ' + plan.changes.length + ' mặt hàng'}
        </button>}
        <button type="button" disabled={saving} onClick={state.reset} className="rounded border border-line px-3 py-2">
          {result ? 'Đóng' : 'Hủy'}
        </button>
      </div>
    </section>
  );
}
