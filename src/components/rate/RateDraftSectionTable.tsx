import { Plus, Trash2 } from 'lucide-react';
import type { DraftRow, DraftSection } from '../../lib/rateProgramDraft';
import { RateDraftCellInput } from './RateDraftCellInput';

interface Props {
  section: DraftSection;
  rows: DraftRow[];
  onCell: (index: number, key: string, value: unknown) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
}

/** Bảng sửa một phần của bản nháp: mỗi ô một ô nhập, thêm và bỏ dòng. */
export function RateDraftSectionTable({ section, rows, onCell, onAdd, onRemove }: Props) {
  const titleId = `rate-draft-${section.id}`;
  return (
    <section aria-labelledby={titleId} className="border-t border-line pt-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 id={titleId} className="text-sm font-semibold text-ink">{section.label}</h3>
        <button type="button" onClick={onAdd} className="inline-flex items-center gap-1 rounded-[var(--r-control)] px-2 py-1 text-xs font-semibold text-accent hover:bg-panel focus-visible:outline-2 focus-visible:outline-accent">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Thêm dòng
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-xs" aria-labelledby={titleId}>
          <thead>
            <tr className="border-b border-line text-left text-ink-muted">
              {section.fields.map(f => (
                <th key={f.key} scope="col" className={`px-1.5 py-1.5 font-semibold ${f.kind === 'longtext' ? 'w-[55%]' : ''}`}>
                  {f.label}{f.required ? ' *' : ''}
                </th>
              ))}
              <th scope="col" className="w-8"><span className="sr-only">Bỏ dòng</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className="border-b border-line/60 align-top">
                {section.fields.map(f => (
                  <td key={f.key} className="px-1.5 py-1">
                    <RateDraftCellInput field={f} value={row[f.key]} onChange={v => onCell(i, f.key, v)} ariaLabel={`${f.label}, dòng ${i + 1}`} />
                  </td>
                ))}
                <td className="px-1 py-1 text-center">
                  <button type="button" onClick={() => onRemove(i)} aria-label={`Bỏ dòng ${i + 1} của ${section.label.toLowerCase()}`}
                    className="rounded-[var(--r-control)] p-1.5 text-ink-muted hover:bg-neg-soft hover:text-neg focus-visible:outline-2 focus-visible:outline-accent">
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={section.fields.length + 1} className="px-1.5 py-3 text-center text-ink-muted">Chưa có dòng nào.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
