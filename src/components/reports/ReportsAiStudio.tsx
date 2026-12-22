import { useState } from 'react';
import { studioFormats, type StudioFormat } from '../../lib/ai/studio';
import { AiChatDialog } from '../ai/AiChatDialog';

export function ReportsAiStudio() {
  const [format, setFormat] = useState<StudioFormat>('auto');
  return <section aria-label="AI Studio" className="flex h-[calc(100dvh-56px)] min-w-0 flex-col bg-panel text-ink">
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
      <h1 className="text-lg font-semibold">AI Studio</h1>
      <select aria-label="Dạng trả lời" value={format} onChange={event => setFormat(event.target.value as StudioFormat)}
        className="min-h-10 max-w-full rounded-lg border border-line bg-panel px-2 text-sm lg:hidden">
        {studioFormats.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select>
      <div role="group" aria-label="Dạng trả lời" className="hidden flex-wrap gap-1 lg:flex">
        {studioFormats.map(item => <button key={item.id} type="button" aria-pressed={format === item.id}
          className="min-h-9 cursor-pointer rounded-lg px-3 text-sm font-medium text-ink-muted hover:bg-surface aria-pressed:bg-accent-soft aria-pressed:text-accent focus-visible:outline-accent"
          onClick={() => setFormat(item.id)}>{item.label}</button>)}
      </div>
    </header>
    <AiChatDialog isOpen mode="studio" studioFormat={format} reportPrompts />
  </section>;
}
