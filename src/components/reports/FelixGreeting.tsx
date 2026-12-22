import { ChevronRight } from 'lucide-react';
import { FelixAiAvatar } from '../ai/FelixAiAvatar';

export function FelixGreeting({ greeting, open, onToggle }: { greeting: string; open: boolean; onToggle: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6 print:hidden">
      <div className="flex items-center gap-3">
        <FelixAiAvatar size="md" showGlow={false} />
        <div>
          <p className="text-base font-semibold text-ink">{greeting}!</p>
        </div>
      </div>
      <button type="button" aria-expanded={open} onClick={onToggle}
        className="inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-accent hover:bg-accent-soft focus-visible:outline-accent">
        {open ? 'Đóng Felix' : 'Hỏi Felix'} <ChevronRight size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
