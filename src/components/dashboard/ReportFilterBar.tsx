import type { ReactNode } from 'react';
import { Input } from '../ui/Field';

export interface FilterOption<F> {
  value: F;
  label: string;
}

interface Props<F> {
  label: string;
  options: FilterOption<F>[];
  active: F;
  onSelect: (value: F) => void;
  query: string;
  onQuery: (q: string) => void;
  /** Bộ lọc thêm đặt cạnh ô tìm (vd chọn cán bộ). */
  extra?: ReactNode;
}

/** Hàng nút lọc và ô tìm khách hàng, kiểu khung theo dõi kỳ due trên dashboard. */
export function ReportFilterBar<F extends string | number>({ label, options, active, onSelect, query, onQuery, extra }: Props<F>) {
  return (
    <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 border-t border-line/60">
      <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1">
        {options.map(o => (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={active === o.value}
            onClick={() => onSelect(o.value)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors duration-150 cursor-pointer ${
              active === o.value
                ? 'bg-panel-muted border-accent text-accent font-bold'
                : 'bg-panel border-line text-ink-muted hover:border-line-strong'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        {extra}
        <Input
          type="search"
          aria-label="Tìm khách hàng"
          placeholder="Tìm mã hoặc tên khách hàng"
          value={query}
          onChange={e => onQuery(e.target.value)}
          className="w-full sm:w-60"
        />
      </div>
    </div>
  );
}
