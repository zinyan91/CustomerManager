import { useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { SmilePlus } from 'lucide-react';

const icons = [['❤️', 'Yêu thích'], ['👍', 'Thích'], ['😂', 'Cười'], ['😮', 'Ngạc nhiên'], ['😢', 'Buồn'], ['😡', 'Tức giận']];

interface Props {
  own: boolean;
  userId: string;
  reactions?: Record<string, string>;
  choose: (icon: string) => Promise<void>;
}

export function RoomReactions({ own, userId, reactions = {}, choose }: Props) {
  const [busy, setBusy] = useState(false);
  const select = async (icon: string) => {
    setBusy(true);
    try { await choose(icon); } finally { setBusy(false); }
  };
  return <div className={`flex flex-wrap items-center gap-1 ${own ? 'justify-end' : ''}`}>
    {icons.map(([icon, label]) => {
      const count = Object.values(reactions).filter(value => value === icon).length;
      return count > 0 && <button key={icon} aria-label={`${label} ${count}`} aria-pressed={reactions[userId] === icon}
        disabled={busy} onClick={() => select(icon)} className="min-h-8 rounded-full border border-line bg-panel px-2 text-xs aria-pressed:border-accent">
        {icon} {count}</button>;
    })}
    <Popover.Root>
      <Popover.Trigger disabled={busy} aria-label="Thả cảm xúc" className="grid size-9 place-items-center rounded-full text-ink-muted hover:bg-panel hover:text-accent"><SmilePlus size={16} /></Popover.Trigger>
      <Popover.Portal><Popover.Content side="top" collisionPadding={8} className="z-50 flex rounded-full border border-line bg-panel p-1 shadow-lg">
        {icons.map(([icon, label]) => <Popover.Close key={icon} aria-label={label} aria-pressed={reactions[userId] === icon}
          onClick={() => select(icon)} className="size-11 rounded-full text-xl hover:bg-surface aria-pressed:bg-surface">{icon}</Popover.Close>)}
      </Popover.Content></Popover.Portal>
    </Popover.Root>
  </div>;
}
