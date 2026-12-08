export interface WorkspaceTab<T extends string> {
  id: T;
  label: string;
}

interface WorkspaceTabsProps<T extends string> {
  tabs: readonly WorkspaceTab<T>[];
  active: T;
  onSelect: (id: T) => void;
  label: string;
  wrap?: boolean;
  /** Tiền tố id: tab là `${idPrefix}-tab-${id}`, vùng nội dung là `${idPrefix}-panel-${id}`. */
  idPrefix: string;
}

/** Dải tab cấp trang ngay dưới tiêu đề; mũi tên trái/phải chuyển tab. */
export function WorkspaceTabs<T extends string>({ tabs, active, onSelect, label, idPrefix, wrap = false }: WorkspaceTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={label}
      data-workspace-panel
      className={`flex items-center gap-1.5 px-4 py-2 border-b border-line bg-surface ${wrap ? 'flex-wrap' : 'overflow-x-auto'}`}
    >
      {tabs.map((item, index) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          id={`${idPrefix}-tab-${item.id}`}
          aria-selected={active === item.id}
          aria-controls={`${idPrefix}-panel-${item.id}`}
          onClick={() => onSelect(item.id)}
          onKeyDown={e => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              e.preventDefault();
              const step = e.key === 'ArrowRight' ? 1 : -1;
              const next = tabs[(index + step + tabs.length) % tabs.length].id;
              onSelect(next);
              document.getElementById(`${idPrefix}-tab-${next}`)?.focus();
            }
          }}
          tabIndex={active === item.id ? 0 : -1}
          className={`shrink-0 whitespace-nowrap px-3.5 py-2 rounded-[var(--r-control)] text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent ${
            active === item.id
              ? 'bg-accent text-accent-ink shadow-2xs'
              : 'text-ink-muted hover:bg-panel hover:text-ink'
          }`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
