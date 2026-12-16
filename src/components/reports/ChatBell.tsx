import { Bell, BellRing } from 'lucide-react';
import { Link } from 'react-router';

export function ChatBell({ unread, onOpen }: { unread: number; onOpen: () => void }) {
  const Icon = unread ? BellRing : Bell;
  return (
    <Link to="/chat" onClick={onOpen} aria-label={unread ? `Thông báo chat, ${unread} tin nhắn mới` : 'Thông báo chat'}
      className="relative grid size-9 place-items-center rounded-xl text-ink-muted hover:bg-surface hover:text-accent focus-visible:outline-accent">
      <Icon size={18} aria-hidden="true" className={unread ? 'text-accent' : ''} />
      {unread > 0 && <span className="absolute top-0 right-0 min-w-4 rounded-full bg-neg text-white px-1 text-center text-[10px] font-bold leading-4">
        {unread > 99 ? '99+' : unread}
      </span>}
    </Link>
  );
}
