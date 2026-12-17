import { segmentClass } from './segmentClass';

interface Props<T extends string> {
  label: string;
  options: { id: T; label: string; count: number; tone?: string }[];
  active: T;
  onSelect: (id: T) => void;
}

export function DebtFilterBar<T extends string>({ label, options, active, onSelect }: Props<T>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1 rounded-[var(--r-control)] bg-surface p-1">
      {options.map(option => {
        const selected = active === option.id;
        return (
          <button key={option.id} type="button" aria-pressed={selected}
            aria-label={`${option.label} ${option.count} khách hàng`} onClick={() => onSelect(option.id)}
            className={`${segmentClass(selected)} inline-flex min-h-9 items-center gap-2 whitespace-nowrap`}>
            {option.label}
            <span className={`min-w-6 rounded px-1.5 py-0.5 tabular-nums ${selected ? 'bg-accent-ink/20' : option.tone ?? 'bg-panel text-ink'}`}>
              {option.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
