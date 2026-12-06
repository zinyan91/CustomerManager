import { useState } from 'react';
import { Brain, Plus, Trash2, X } from 'lucide-react';
import type { AiMemoryItem } from '../../types/ai';

interface AiMemoryPanelProps {
  memories: readonly AiMemoryItem[];
  canSave: boolean;
  onAdd: (content: string) => void;
  onRemove: (id: string) => void;
  onClearAll: () => void;
  onClose: () => void;
}

export function AiMemoryPanel({
  memories,
  canSave,
  onAdd,
  onRemove,
  onClearAll,
  onClose,
}: AiMemoryPanelProps) {
  const [draft, setDraft] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !canSave) return;
    onAdd(text);
    setDraft('');
  };

  return (
    <div className="shrink-0 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 px-3.5 py-3 text-xs space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
          <Brain className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
          <span>Bộ nhớ dài hạn xuyên suốt các đoạn chat ({memories.length})</span>
        </div>
        <div className="flex items-center gap-2">
          {memories.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="text-[11px] text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
            >
              Xóa tất cả
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bộ nhớ dài hạn"
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {!canSave ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Đăng nhập tài khoản để lưu ghi chú bộ nhớ dài hạn riêng cho bạn.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Thêm ghi chú hoặc quy ước để AI luôn nhớ..."
            aria-label="Ghi chú bộ nhớ mới"
            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 focus:outline-hidden focus:border-teal-600"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            className="px-2.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-600 disabled:opacity-40 text-white font-medium flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Lưu</span>
          </button>
        </form>
      )}

      {memories.length === 0 ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Chưa có ghi chú nào. Bạn có thể thêm ở trên hoặc dặn trực tiếp trong chat (ví dụ: &ldquo;Hãy nhớ giúp tôi...&rdquo;).
        </p>
      ) : (
        <ul className="max-h-36 overflow-y-auto space-y-1 pr-1">
          {memories.map((item) => (
            <li
              key={item.id}
              className="flex items-start justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
            >
              <span className="leading-snug break-words flex-1 min-w-0">{item.content}</span>
              <button
                type="button"
                onClick={() => onRemove(item.id)}
                aria-label={`Xóa ghi chú ${item.content}`}
                className="p-0.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 shrink-0 cursor-pointer"
                title="Xóa ghi chú này"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
