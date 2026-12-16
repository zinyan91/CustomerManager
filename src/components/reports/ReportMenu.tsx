import { useState } from 'react';
import { Link } from 'react-router';
import { ChevronDown, type LucideIcon } from 'lucide-react';

interface Props {
  title: string;
  menuId: string;
  icon: LucideIcon;
  current: string | null;
  items: readonly { id: string; path: string; label: string }[];
  onSelect?: () => void;
}

export function ReportMenu({ title, menuId, icon: Icon, current, items, onSelect }: Props) {
  const [toggle, setToggle] = useState({ current, expanded: !!current });
  const expanded = toggle.current === current ? toggle.expanded : !!current;

  return (
    <div>
      <button type="button" aria-expanded={expanded} aria-controls={menuId}
        onClick={() => setToggle({ current, expanded: !expanded })}
        className="flex min-h-11 w-full items-center gap-3 px-3 rounded-lg text-sm font-semibold text-ink-muted hover:bg-surface cursor-pointer aria-expanded:text-accent">
        <Icon size={18} aria-hidden="true" />
        {title}
        <ChevronDown size={15} className={expanded ? 'ml-auto rotate-180' : 'ml-auto'} aria-hidden="true" />
      </button>
      <div id={menuId} hidden={!expanded} className="ml-5 pl-2 border-l border-line">
        {items.map(({ id, label, path }) => (
          <Link key={id} to={path} aria-current={current === id ? 'page' : undefined}
            onClick={onSelect}
            className="flex items-center min-h-10 py-2 px-3 rounded-lg text-sm text-ink-muted hover:bg-surface aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent aria-[current=page]:font-semibold">
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}
