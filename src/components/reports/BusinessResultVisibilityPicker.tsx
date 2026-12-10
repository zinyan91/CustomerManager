import * as Popover from '@radix-ui/react-popover';
import { Columns3 } from 'lucide-react';
import type { KqkdColumn } from '../../types/businessResult';
import { Button } from '../ui/Button';

interface Props {
  columns: KqkdColumn[];
  hidden: ReadonlySet<string>;
  onToggle: (id: string) => void;
  onShowAll: () => void;
  hiddenRowCount: number;
  showHiddenRows: boolean;
  onShowHiddenRows: (value: boolean) => void;
}

export function BusinessResultVisibilityPicker({ columns, hidden, onToggle, onShowAll, hiddenRowCount, showHiddenRows, onShowHiddenRows }: Props) {
  const hiddenCount = columns.filter(column => hidden.has(column.id)).length;
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button size="sm" variant="secondary" leftIcon={<Columns3 className="h-3.5 w-3.5" />}>
          Hiển thị bảng
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content aria-label="Hiển thị bảng" align="end" sideOffset={6}
          className="z-50 w-64 max-w-[calc(100vw-1rem)] rounded-lg border border-line bg-panel text-ink shadow-lg">
          <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
            <span className="text-sm font-semibold">Cột hiển thị</span>
            <Button size="sm" variant="ghost" disabled={!hiddenCount} onClick={onShowAll}>Hiện tất cả cột</Button>
          </div>
          {hiddenRowCount > 0 && (
            <label className="flex cursor-pointer items-center gap-2 border-b border-line px-3 py-2 text-sm font-medium">
              <input type="checkbox" className="h-4 w-4 shrink-0 accent-accent"
                checked={showHiddenRows} onChange={event => onShowHiddenRows(event.target.checked)} />
              Hiện dòng đang ẩn ({hiddenRowCount})
            </label>
          )}
          <div className="max-h-64 overflow-y-auto p-1.5">
            {columns.map(column => (
              <label key={column.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-panel-muted">
                <input type="checkbox" className="h-4 w-4 shrink-0 accent-accent"
                  checked={!hidden.has(column.id)} onChange={() => onToggle(column.id)} />
                {column.label}
              </label>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
