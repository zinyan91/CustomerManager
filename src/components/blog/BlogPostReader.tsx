import { ArrowLeft, Edit3, Pin, Printer, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { extractToc, renderBlogMarkdown } from '../../lib/blog/markdown';
import { buildBlogPostPrintHtml } from '../../lib/blog/printHtml';
import type { BlogPost } from '../../lib/blog/types';
import { printHtmlDoc } from '../../lib/printHtmlDoc';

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
    if (!printHtmlDoc(buildBlogPostPrintHtml(post), post.title)) {
      window.print();
    }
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
