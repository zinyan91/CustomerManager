import { changeComparisonDate, comparisonLabels, savedComparison } from '../../lib/businessResult/comparison';
import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import type { KqkdColumn, KqkdRow, KqkdSheet } from '../../types/businessResult';
import {
  addRow, cellValue, formatKqkdNumber, moveColumn, moveRow, parseKqkdInput, periodColumns,
  hiddenRowIds, isComputedKqkdCell, removeColumn, removeRow, rowNumbers, setCell, updateColumn, updateRow, visibleRows,
} from '../../lib/businessResult/sheet';
import { fmtDecimals, parseDecimalNumber } from '../../lib/utils';

interface Props {
  sheet: KqkdSheet;
  editing: boolean;
  /** Hiện cả dòng đánh dấu Ẩn (mờ) và đánh số như dòng thường. */
  showHidden?: boolean;
  hiddenColumns?: ReadonlySet<string>;
  displayColumns?: KqkdColumn[];
  allowRowVisibility?: boolean;
  onEdit: (fn: (s: KqkdSheet) => KqkdSheet) => void;
}

const fmt = (v: number | null) => formatKqkdNumber(v, (n, d) => fmtDecimals(n, d, ''));
const parse = (s: string) => parseKqkdInput(s, parseDecimalNumber);

const cellInput =
  'w-full min-w-0 bg-transparent px-1.5 py-1 rounded-[var(--r-control)] border text-xs focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/30';

const iconBtn =
  'inline-flex h-5 w-5 items-center justify-center rounded text-ink-muted hover:bg-panel-muted hover:text-ink cursor-pointer disabled:opacity-30 disabled:cursor-default';

/** Ô chữ: cập nhật ngay khi gõ để bấm Lưu không bị trễ; Escape hoàn tác về giá trị trước đó. */
function TextCell({ value, onCommit, label, className = '' }: { value: string; onCommit: (v: string) => void; label: string; className?: string }) {
  const [text, setText] = useState(value);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setText(value);
  }, [value, focused]);
  return (
    <input
      aria-label={label}
      value={text}
      onFocus={() => setFocused(true)}
      onChange={e => {
        const next = e.target.value;
        setText(next);
        onCommit(next);
      }}
      onBlur={() => {
        setFocused(false);
        if (text !== value) onCommit(text);
      }}
      onKeyDown={e => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          setText(value);
          onCommit(value);
        }
      }}
      className={`${cellInput} border-line/60 ${className}`}
    />
  );
}

const isIncompleteNumberInput = (raw: string) => {
  const s = raw.trim();
  return s === '-' || s === '+' || s === '(';
};

/** Ô số: nhận "1.234", "(212)", "-" hoặc để trống; ghi ngay khi hợp lệ để bấm Lưu luôn được. */
function NumberCell({ value, onCommit, label }: { value: number | null; onCommit: (v: number | null) => void; label: string }) {
  const shown = value === null ? '' : fmt(value);
  const [text, setText] = useState(shown);
  const [focused, setFocused] = useState(false);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    if (!focused) {
      setText(shown);
      setBad(false);
    }
  }, [shown, focused]);
  return (
    <input
      aria-label={label}
      aria-invalid={bad || undefined}
      inputMode="decimal"
      value={text}
      onFocus={() => setFocused(true)}
      onChange={e => {
        const raw = e.target.value;
        setText(raw);
        if (isIncompleteNumberInput(raw)) {
          setBad(false);
          return;
        }
        const v = parse(raw);
        if (v === undefined) {
          setBad(true);
          return;
        }
        setBad(false);
        onCommit(v);
      }}
      onBlur={() => {
        setFocused(false);
        const v = parse(text);
        if (v === undefined) {
          setBad(true);
          return;
        }
        setBad(false);
        if (v !== value) onCommit(v);
        setText(v === null ? '' : fmt(v));
      }}
      onKeyDown={e => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          setText(shown);
          setBad(false);
          onCommit(value);
        }
      }}
      className={`${cellInput} text-right font-mono ${bad ? 'border-neg' : 'border-line/60'}`}
    />
  );
}

function ColumnHeader({ sheet, col, leftStep, rightStep, editing, onEdit }: {
  sheet: KqkdSheet;
  col: KqkdColumn;
  leftStep: number;
  rightStep: number;
  editing: boolean;
  onEdit: Props['onEdit'];
}) {
  const computed = col.kind !== 'value';
  const thClass = `text-center align-top ${computed ? 'bg-panel-muted' : ''}`;
  if (!editing) return <th scope="col" className={`${thClass} min-w-[7rem]`}><span className={col.kind === 'diff' ? 'whitespace-nowrap' : 'inline-block max-w-32 whitespace-normal'}>{col.label}</span></th>;

  const sources = sheet.columns.filter(c => c.kind === 'value');
  const periods = periodColumns(sheet);
  return (
    <th className={`${thClass} ${col.kind === 'diff' ? 'min-w-[13.5rem]' : 'min-w-[8.5rem]'}`}>
      <div className="space-y-1">
        {col.kind === 'diff' && comparisonLabels.some(name => name === col.label) ? (
          <select aria-label={`Tên cột ${col.label}`} value={col.label} className={cellInput}
            onChange={e => onEdit(s => updateColumn(s, col.id, { label: e.target.value }))}>
            {comparisonLabels.map(name => (
              <option key={name} disabled={name !== col.label && !!savedComparison(sheet, name)}>{name}</option>
            ))}
          </select>
        ) : (
          <TextCell value={col.label} label={`Tên cột ${col.label}`} onCommit={v => onEdit(s => updateColumn(s, col.id, { label: v }))} className="text-center font-semibold" />
        )}
        {col.kind === 'diff' && (
          <div className="flex items-center gap-1 font-normal">
            <select aria-label="Từ mốc" value={col.subtrahend} onChange={e => onEdit(s => changeComparisonDate(s, col, { subtrahend: e.target.value }))} className="w-full min-w-[6rem] px-1 py-0.5 text-[11px] bg-surface border border-line/60 rounded">
              {!col.subtrahend && <option value="" disabled>—</option>}
              {periods.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
            <span aria-hidden="true">→</span>
            <select aria-label="Đến mốc" value={col.minuend} onChange={e => onEdit(s => changeComparisonDate(s, col, { minuend: e.target.value }))} className="w-full min-w-[6rem] px-1 py-0.5 text-[11px] bg-surface border border-line/60 rounded">
              {periods.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>
        )}
        {col.kind === 'gap' && (
          <select aria-label="Cột kế hoạch" value={col.plan} onChange={e => onEdit(s => updateColumn(s, col.id, { plan: e.target.value }))} className="w-full text-[10px] font-normal bg-surface border border-line/60 rounded">
            {sources.map(c => <option key={c.id} value={c.id}>KH: {c.label}</option>)}
          </select>
        )}
        <div className="flex items-center justify-center gap-0.5">
          <button type="button" className={iconBtn} disabled={!leftStep} onClick={() => onEdit(s => moveColumn(s, col.id, leftStep))} aria-label={`Chuyển cột ${col.label} sang trái`}><ChevronLeft className="h-3.5 w-3.5" /></button>
          <button type="button" className={iconBtn} disabled={!rightStep} onClick={() => onEdit(s => moveColumn(s, col.id, rightStep))} aria-label={`Chuyển cột ${col.label} sang phải`}><ChevronRight className="h-3.5 w-3.5" /></button>
          <button type="button" className={`${iconBtn} hover:text-neg`} onClick={() => onEdit(s => removeColumn(s, col.id))} aria-label={`Xóa cột ${col.label}`}><X className="h-3.5 w-3.5" /></button>
        </div>
      </div>
    </th>
  );
}

function RowCells({ sheet, columns, row, editing, onEdit }: {
  sheet: KqkdSheet; columns: readonly KqkdColumn[]; row: KqkdRow; editing: boolean; onEdit: Props['onEdit'];
}) {
  return (
    <>
      {columns.map(col => {
        const computed = isComputedKqkdCell(sheet, row, col);
        const v = cellValue(sheet, row, col);
        if (editing && !computed) {
          return (
            <td key={col.id} className="p-0.5">
              <NumberCell value={v} label={`${row.label} – ${col.label}`} onCommit={n => onEdit(s => setCell(s, row.id, col.id, n))} />
            </td>
          );
        }
        const formatted = fmt(v);
        const isDiffOrGap = col.kind === 'diff' || col.kind === 'gap';
        // Màu chữ đặt trên span: .table-fintech tbody td cố định màu chữ của ô.
        const tone = v === null || formatted === '' || formatted === '-'
          ? 'text-ink-faint'
          : v < 0
            ? 'text-neg font-medium'
            : isDiffOrGap && v > 0
              ? 'text-pos font-medium'
              : '';
        return (
          <td key={col.id} className={`text-right font-mono whitespace-nowrap ${computed ? 'bg-panel-muted/60' : ''} ${row.sub ? 'italic' : ''}`}>
            {tone ? <span className={tone}>{formatted}</span> : formatted}
          </td>
        );
      })}
    </>
  );
}

export function BusinessResultTable({ sheet, displayColumns = sheet.columns, editing, showHidden = false, hiddenColumns, allowRowVisibility = true, onEdit }: Props) {
  const nums = rowNumbers(sheet, { includeHidden: showHidden });
  const hidden = hiddenRowIds(sheet);
  const shown = new Set(visibleRows(sheet, { includeHidden: showHidden }));
  const rows = sheet.rows.flatMap((row, index) => shown.has(row) ? [{ row, index }] : []);
  const visible = displayColumns.flatMap((col, index) => hiddenColumns?.has(col.id) ? [] : [
    { col, index: editing ? sheet.columns.indexOf(col) : index },
  ]);
  const columns = visible.map(({ col }) => col);
  return (
    <div role="region" aria-label="Bảng kết quả kinh doanh" tabIndex={0} className="w-full min-w-0 overflow-x-auto bg-panel">
      <table data-kqkd-table className="table-fintech w-full text-[13px]">
        <thead>
          <tr>
            <th className="w-10 text-center sticky left-0 z-10 bg-panel-muted">STT</th>
            <th className="text-left w-32 min-w-32 sm:w-40 sm:min-w-40 sticky left-10 z-10 bg-panel-muted">Chỉ tiêu</th>
            <th className="text-center min-w-28 whitespace-nowrap">ĐVT</th>
            {visible.map(({ col, index }, i) => (
              <ColumnHeader key={col.id} sheet={sheet} col={col}
                leftStep={(visible[i - 1]?.index ?? index) - index}
                rightStep={(visible[i + 1]?.index ?? index) - index}
                editing={editing} onEdit={onEdit} />
            ))}
            {editing && <th className="text-center w-40">Dòng</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ row, index }) => {
            const stickyBg = editing && hidden.has(row.id) ? 'bg-panel-muted' : !row.sub ? 'bg-surface' : 'bg-panel';
            return (
            <tr key={row.id} className={editing && hidden.has(row.id) ? 'bg-panel-muted/40' : !row.sub ? 'bg-surface' : undefined}>
              <td className={`text-center sticky left-0 z-[1] ${stickyBg} font-semibold`}>{nums.get(row.id) ?? ''}</td>
              <td className={`max-w-32 sm:max-w-40 wrap-anywhere sticky left-10 z-[1] ${stickyBg} ${row.sub ? 'italic pl-6' : 'font-semibold text-ink'}`}>
                {editing
                  ? <TextCell value={row.label} label="Tên chỉ tiêu" onCommit={v => onEdit(s => updateRow(s, row.id, { label: v }))} />
                  : row.sub ? `+ ${row.label}` : row.label}
              </td>
              <td className={`text-center whitespace-nowrap text-ink-muted ${row.sub ? 'italic' : ''}`}>
                {editing
                  ? <TextCell value={row.unit} label={`Đơn vị tính ${row.label}`} onCommit={v => onEdit(s => updateRow(s, row.id, { unit: v }))} className="text-center" />
                  : row.unit}
              </td>
              <RowCells sheet={sheet} columns={columns} row={row} editing={editing} onEdit={onEdit} />
              {editing && (
                <td className="whitespace-nowrap">
                  <div className="flex items-center gap-1">
                    <label className="flex items-center gap-1 text-[10px] text-ink-muted cursor-pointer" title="Dòng chi tiết của dòng chính phía trên">
                      <input type="checkbox" checked={row.sub} onChange={e => onEdit(s => updateRow(s, row.id, { sub: e.target.checked }))} className="accent-accent" />
                      Con
                    </label>
                    <label className="flex items-center gap-1 text-[10px] text-ink-muted cursor-pointer" title="Số phát sinh trong kỳ: GAP so với tổng các mốc. Bỏ chọn: số dư, GAP so với mốc gần nhất.">
                      <input type="checkbox" checked={row.cumulative} onChange={e => onEdit(s => updateRow(s, row.id, { cumulative: e.target.checked }))} className="accent-accent" />
                      Cộng dồn
                    </label>
                    {allowRowVisibility && !row.sub && (
                      <label className="flex items-center gap-1 text-[10px] text-ink-muted cursor-pointer" title="Ẩn dòng này và các dòng chi tiết bên dưới khỏi bảng xem và bản xuất">
                        <input type="checkbox" checked={row.hidden === true} onChange={e => onEdit(s => updateRow(s, row.id, { hidden: e.target.checked }))} className="accent-accent" />
                        Ẩn
                      </label>
                    )}
                    <button type="button" className={iconBtn} disabled={index === 0} onClick={() => onEdit(s => moveRow(s, row.id, -1))} aria-label={`Chuyển dòng ${row.label} lên`}><ArrowUp className="h-3.5 w-3.5" /></button>
                    <button type="button" className={iconBtn} disabled={index === sheet.rows.length - 1} onClick={() => onEdit(s => moveRow(s, row.id, 1))} aria-label={`Chuyển dòng ${row.label} xuống`}><ArrowDown className="h-3.5 w-3.5" /></button>
                    <button type="button" className={iconBtn} onClick={() => onEdit(s => addRow(s, row.id))} aria-label={`Thêm dòng dưới ${row.label}`}><Plus className="h-3.5 w-3.5" /></button>
                    <button type="button" className={`${iconBtn} hover:text-neg`} onClick={() => onEdit(s => removeRow(s, row.id))} aria-label={`Xóa dòng ${row.label}`}><X className="h-3.5 w-3.5" /></button>
                  </div>
                </td>
              )}
            </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
