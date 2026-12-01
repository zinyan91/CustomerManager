import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Eye, PenLine } from 'lucide-react';
import { renderBlogMarkdown } from '../../lib/blog/markdown';
import { parseTagsInput } from '../../lib/blog/slug';
import { BLOG_CATEGORIES, type BlogPost, type BlogPostDraft } from '../../lib/blog/types';

interface BlogPostEditorProps {
  initial?: BlogPost | null;
  saving: boolean;
  onSave: (draft: BlogPostDraft) => Promise<boolean>;
  onCancel: () => void;
}

const SNIPPETS: readonly { label: string; text: string }[] = [
  { label: 'Tiêu đề H2', text: '\n## Tiêu đề mục\n' },
  { label: 'Tiêu đề H3', text: '\n### Mục con\n' },
  { label: 'Bảng so sánh', text: '\n| Nội dung | Quy định cũ | Quy định mới |\n| --- | --- | --- |\n| Mục 1 | ... | ... |\n' },
  { label: 'Trích dẫn', text: '\n> **Lưu ý:** ...\n' },
  { label: 'Danh sách', text: '\n- Điểm 1\n- Điểm 2\n' },
];

export function BlogPostEditor({ initial, saving, onSave, onCancel }: BlogPostEditorProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [category, setCategory] = useState(initial?.category ?? BLOG_CATEGORIES[0]);
  const [summary, setSummary] = useState(initial?.summary ?? '');
  const [tagsRaw, setTagsRaw] = useState(initial?.tags.join(', ') ?? '');
  const [isPinned, setIsPinned] = useState(initial?.isPinned ?? false);
  const [content, setContent] = useState(initial?.content ?? '');
  const [preview, setPreview] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const previewHtml = useMemo(() => (preview ? renderBlogMarkdown(content) : ''), [preview, content]);

  const insertSnippet = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => prev + snippet);
      return;
    }
    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    const next = content.slice(0, start) + snippet + content.slice(end);
    setContent(next);
    setTimeout(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    }, 0);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    await onSave({
      title: title.trim(),
      category,
      summary: summary.trim(),
      content,
      tags: parseTagsInput(tagsRaw),
      isPinned,
    });
  };

  const inputCls =
    'w-full px-3 py-2 rounded-[var(--r-control)] border border-line bg-panel text-xs text-ink focus:outline-none focus:border-accent';

  return (
    <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line/70">
        <h2 className="text-base font-bold text-ink">
          {initial && !initial.isSeedOnly ? 'Chỉnh sửa bài viết' : 'Viết bài nghiệp vụ mới'}
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="px-3.5 py-1.5 rounded-[var(--r-control)] border border-line bg-surface text-xs font-semibold text-ink cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={saving || !title.trim() || !content.trim()}
            className="px-4 py-1.5 rounded-[var(--r-control)] bg-accent text-accent-ink text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Đang lưu...' : 'Đăng bài'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="md:col-span-2 space-y-1">
          <label htmlFor="blog-title" className="block text-xs font-semibold text-ink-muted">Tiêu đề bài viết</label>
          <input
            id="blog-title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ví dụ: Đối soát Quy chế Bảo đảm 192/2026/QĐ-HĐQT"
            className={inputCls}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="blog-category" className="block text-xs font-semibold text-ink-muted">Chuyên mục</label>
          <select
            id="blog-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={inputCls}
          >
            {BLOG_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
        <div className="md:col-span-2 space-y-1">
          <label htmlFor="blog-summary" className="block text-xs font-semibold text-ink-muted">Tóm tắt ngắn</label>
          <input
            id="blog-summary"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Kết luận chính hoặc phạm vi văn bản đối soát..."
            className={inputCls}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="blog-tags" className="block text-xs font-semibold text-ink-muted">Thẻ gắn (cách nhau dấu phẩy)</label>
          <input
            id="blog-tags"
            value={tagsRaw}
            onChange={(e) => setTagsRaw(e.target.value)}
            placeholder="QĐ 192, TSBĐ, LTV"
            className={inputCls}
          />
        </div>
      </div>

      <label className="inline-flex items-center gap-2 text-xs text-ink cursor-pointer">
        <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} />
        <span>Ghim bài viết lên đầu Blog</span>
      </label>

      <div className="border border-line rounded-[var(--r-control)] overflow-hidden">
        <div className="px-3 py-2 bg-surface border-b border-line flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {!preview &&
              SNIPPETS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => insertSnippet(s.text)}
                  className="px-2 py-1 rounded border border-line bg-panel hover:bg-panel-muted text-[11px] font-medium text-ink cursor-pointer"
                >
                  + {s.label}
                </button>
              ))}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPreview(false)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${!preview ? 'bg-accent text-accent-ink' : 'text-ink-muted hover:text-ink'}`}
            >
              <PenLine className="w-3 h-3" /> Soạn thảo
            </button>
            <button
              type="button"
              onClick={() => setPreview(true)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${preview ? 'bg-accent text-accent-ink' : 'text-ink-muted hover:text-ink'}`}
            >
              <Eye className="w-3 h-3" /> Xem trước
            </button>
          </div>
        </div>

        {preview ? (
          <div className="p-4 bg-panel min-h-[340px]" dangerouslySetInnerHTML={{ __html: previewHtml || '<p class="text-xs text-ink-faint">Chưa có nội dung.</p>' }} />
        ) : (
          <textarea
            ref={textareaRef}
            required
            rows={16}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Soạn nội dung bằng Markdown (hỗ trợ tiêu đề ##, bảng | ... |, trích dẫn >, danh sách - )..."
            className="w-full p-3 bg-panel text-xs font-mono text-ink leading-relaxed focus:outline-none resize-y"
          />
        )}
      </div>
    </form>
  );
}
