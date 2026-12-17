import type { ElementType } from 'react';
import { Link } from 'react-router';
import { ChevronDown, type LucideIcon } from 'lucide-react';

export interface MenuControl {
  expanded: boolean;
  onToggle: () => void;
}

interface Props extends MenuControl {
  title: string;
  menuId: string;
  icon: LucideIcon;
  current: string | null;
  items: readonly { id: string; path: string; label: string; icon?: ElementType }[];
  onSelect?: () => void;
}

export function ReportMenu({ title, menuId, icon: Icon, current, items, onSelect, expanded, onToggle }: Props) {
  return (
    <div>
      <button type="button" aria-expanded={expanded} aria-controls={menuId}
        onClick={onToggle}
        className="flex min-h-11 w-full items-center gap-3 px-3 rounded-lg font-semibold text-ink-muted hover:bg-surface cursor-pointer aria-expanded:text-accent">
        <Icon size={18} aria-hidden="true" />
        {title}
        <ChevronDown size={15} className={expanded ? 'ml-auto rotate-180' : 'ml-auto'} aria-hidden="true" />
      </button>
      <div id={menuId} hidden={!expanded} className="ml-4 pl-1 border-l border-line">
        {items.map(({ id, label, path, icon: ItemIcon }) => (
          <Link key={id} to={path} aria-current={current === id ? 'page' : undefined}
            onClick={onSelect}
            className="flex items-center min-h-10 py-2 px-2 rounded-lg text-ink-muted hover:bg-surface aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent aria-[current=page]:font-semibold">
            {ItemIcon && <ItemIcon size={16} aria-hidden="true" />}
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}
