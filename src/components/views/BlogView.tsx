import { Newspaper, Pin, Plus, RefreshCw, Search } from 'lucide-react';
import { useBlogController } from '../../hooks/useBlogController';
import { BLOG_CATEGORIES } from '../../lib/blog/types';
import { BlogPostEditor } from '../blog/BlogPostEditor';
import { BlogPostReader } from '../blog/BlogPostReader';
import { ErrorState, LoadingState } from '../ui/FeedbackStates';

export function BlogView() {
  const ctrl = useBlogController();

  return (
    <div data-workspace-page className="w-full font-app">
      <div data-workspace-panel className="px-4 sm:px-6 py-4 bg-panel border-b border-line/70 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-[var(--r-control)] bg-accent-soft text-accent">
              <Newspaper className="w-4 h-4" />
            </span>
            <h1 className="text-base sm:text-lg font-bold text-ink">Blog nghiệp vụ</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void ctrl.reload()}
              disabled={ctrl.loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--r-control)] border border-line bg-surface hover:bg-panel-muted text-xs font-semibold text-ink cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Làm mới
            </button>
            <button
              type="button"
              onClick={ctrl.openNew}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--r-control)] bg-accent text-accent-ink text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Viết bài mới
            </button>
          </div>
        </div>

        {ctrl.mode === 'list' && (
          <div className="workspace-toolbar p-2 rounded-[var(--r-control)] flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-ink-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={ctrl.query}
                onChange={(e) => ctrl.setQuery(e.target.value)}
                placeholder="Tìm tiêu đề bài viết, số hiệu QĐ, từ khóa, tác giả..."
                className="w-full pl-8 pr-3 py-1.5 rounded-[var(--r-control)] border border-line bg-panel text-xs text-ink focus:outline-none focus:border-accent"
              />
            </div>
            <select
              aria-label="Lọc chuyên mục"
              value={ctrl.category}
              onChange={(e) => ctrl.setCategory(e.target.value)}
              className="px-3 py-1.5 rounded-[var(--r-control)] border border-line bg-panel text-xs text-ink"
            >
              <option value="all">Tất cả chuyên mục</option>
              {BLOG_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        )}
      </div>

      {ctrl.loadError && (
        <div role="alert" className="mx-4 sm:mx-6 mt-4">
          <ErrorState message={ctrl.loadError} onRetry={() => void ctrl.reload()} />
        </div>
      )}

      {ctrl.actionError && (
        <div role="alert" className="mx-4 sm:mx-6 mt-4 p-3 rounded-[var(--r-control)] border border-neg/40 bg-neg-soft text-xs text-neg flex items-center justify-between gap-2">
          <span>{ctrl.actionError}</span>
          <button type="button" onClick={() => ctrl.setActionError(null)} className="font-semibold underline cursor-pointer">Đóng</button>
        </div>
      )}

      {ctrl.loading && ctrl.posts.length === 0 ? (
        <div className="p-8" role="status"><LoadingState text="Đang tải bài viết..." /></div>
      ) : ctrl.mode === 'edit' ? (
        <BlogPostEditor
          initial={ctrl.editingPost}
          saving={ctrl.saving}
          onSave={ctrl.savePost}
          onCancel={() => ctrl.setMode(ctrl.selectedPost ? 'read' : 'list')}
        />
      ) : ctrl.mode === 'read' && ctrl.selectedPost ? (
        <BlogPostReader
          post={ctrl.selectedPost}
          canModify={ctrl.canModify(ctrl.selectedPost)}
          onBack={() => ctrl.setMode('list')}
          onEdit={() => ctrl.openEdit(ctrl.selectedPost!)}
          onDelete={() => void ctrl.deletePost(ctrl.selectedPost!)}
        />
      ) : (
        <div className="p-4 sm:p-6 space-y-3">
          {ctrl.filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-ink-muted">Không có bài viết nào khớp với bộ lọc hiện tại.</div>
          ) : (
            ctrl.filtered.map((post) => (
              <article
                key={post.id}
                className="p-4 rounded-[var(--r-panel)] border border-line bg-surface/50 hover:border-accent/60 transition-colors space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-accent-soft text-accent font-semibold">{post.category}</span>
                    {post.isPinned && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-warn-soft text-warn font-semibold">
                        <Pin className="w-3 h-3" /> Ghim
                      </span>
                    )}
                    <span className="text-ink-muted">{post.authorName}</span>
                    <span className="text-ink-faint font-mono">{new Date(post.updatedAt).toLocaleDateString('vi-VN')}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => ctrl.openRead(post.id)}
                    className="px-3 py-1 rounded-[var(--r-control)] bg-accent text-accent-ink text-xs font-semibold cursor-pointer"
                  >
                    Đọc chi tiết
                  </button>
                </div>

                <h2 className="text-sm sm:text-base font-bold text-ink">
                  <button type="button" onClick={() => ctrl.openRead(post.id)} className="text-left hover:text-accent cursor-pointer">
                    {post.title}
                  </button>
                </h2>

                {post.summary && <p className="text-xs text-ink-muted leading-relaxed">{post.summary}</p>}

                {post.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {post.tags.map((t) => (
                      <span key={t} className="px-2 py-0.5 rounded border border-line bg-panel text-[11px] text-ink-muted">
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      )}
    </div>
  );
}
