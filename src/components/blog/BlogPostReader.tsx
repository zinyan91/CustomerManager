import { ArrowLeft, Edit3, Pin, Printer, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { extractToc, renderBlogMarkdown } from '../../lib/blog/markdown';
import type { BlogPost } from '../../lib/blog/types';

interface BlogPostReaderProps {
  post: BlogPost;
  canModify: boolean;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function BlogPostReader({ post, canModify, onBack, onEdit, onDelete }: BlogPostReaderProps) {
  const toc = useMemo(() => extractToc(post.content), [post.content]);
  const html = useMemo(() => renderBlogMarkdown(post.content), [post.content]);

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=960,height=800');
    if (!win) {
      window.print();
      return;
    }
    win.document.write(`<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>${post.title}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm 15mm; }
    body { font-family: "Times New Roman", Arial, sans-serif; font-size: 11pt; line-height: 1.45; color: #0f172a; margin: 0; }
    h1 { font-size: 15pt; margin: 0 0 8px; }
    h2 { font-size: 13pt; margin: 16px 0 6px; color: #0b4a6f; page-break-after: avoid; }
    h3 { font-size: 11.5pt; margin: 12px 0 4px; page-break-after: avoid; }
    .meta { font-size: 9.5pt; color: #475569; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 1px solid #cbd5e1; }
    blockquote { margin: 10px 0; padding: 8px 12px; border-left: 3px solid #0284c7; background: #f8fafc; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 9.5pt; }
    th, td { border: 1px solid #94a3b8; padding: 5px 7px; text-align: left; vertical-align: top; }
    th { background: #e2e8f0; font-weight: bold; }
    tr { page-break-inside: avoid; }
    ul, ol { margin: 6px 0; padding-left: 20px; }
  </style>
</head>
<body>
  <h1>${post.title}</h1>
  <div class="meta">${post.category} · ${post.authorName} · Cập nhật ${new Date(post.updatedAt).toLocaleDateString('vi-VN')}</div>
  ${html}
</body>
</html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <div className="flex flex-col lg:flex-row">
      <div className="flex-1 min-w-0 p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line/70">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--r-control)] border border-line bg-surface hover:bg-panel-muted text-xs font-semibold text-ink cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Danh sách bài viết
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--r-control)] border border-line bg-surface hover:bg-panel-muted text-xs font-semibold text-ink cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              In A4
            </button>
            {canModify && (
              <>
                <button
                  type="button"
                  onClick={onEdit}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--r-control)] bg-accent text-accent-ink text-xs font-semibold cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Sửa bài
                </button>
                <button
                  type="button"
                  onClick={onDelete}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--r-control)] border border-neg/40 text-neg hover:bg-neg-soft text-xs font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Xóa
                </button>
              </>
            )}
          </div>
        </div>

        <header className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2 py-0.5 rounded bg-accent-soft text-accent font-semibold">{post.category}</span>
            {post.isPinned && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-warn-soft text-warn font-semibold">
                <Pin className="w-3 h-3" /> Đã ghim
              </span>
            )}
            <span className="text-ink-muted">{post.authorName}</span>
            <span className="text-ink-faint">·</span>
            <span className="font-mono text-ink-faint">{new Date(post.updatedAt).toLocaleDateString('vi-VN')}</span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-ink leading-snug">{post.title}</h2>
          {post.summary && <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">{post.summary}</p>}
          {post.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {post.tags.map((t) => (
                <span key={t} className="px-2 py-0.5 rounded border border-line bg-surface text-[11px] text-ink-muted">
                  #{t}
                </span>
              ))}
            </div>
          )}
        </header>

        <article
          className="pt-2 space-y-2"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>

      {toc.length > 0 && (
        <aside className="lg:w-72 shrink-0 border-t lg:border-t-0 lg:border-l border-line/70 bg-surface/40 p-4 space-y-2">
          <div className="text-xs font-bold text-ink">Mục lục bài viết</div>
          <nav aria-label="Mục lục bài viết" className="space-y-1">
            {toc.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className={`block text-xs hover:text-accent transition-colors ${
                  item.level === 3 ? 'pl-3 text-ink-faint' : 'font-medium text-ink-muted'
                }`}
              >
                {item.text}
              </a>
            ))}
          </nav>
        </aside>
      )}
    </div>
  );
}
