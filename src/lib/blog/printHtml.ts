import { escapeHtml } from '../escapeHtml';
import { renderBlogMarkdown } from './markdown';
import type { BlogPost } from './types';

export type BlogPostPrintable = Pick<BlogPost, 'title' | 'category' | 'authorName' | 'updatedAt' | 'content'>;

export function buildBlogPostPrintHtml(post: BlogPostPrintable): string {
  const safeTitle = escapeHtml(post.title);
  const safeCategory = escapeHtml(post.category);
  const safeAuthor = escapeHtml(post.authorName);
  const safeDate = escapeHtml(new Date(post.updatedAt).toLocaleDateString('vi-VN'));
  const safeContentHtml = renderBlogMarkdown(post.content);

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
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
  <h1>${safeTitle}</h1>
  <div class="meta">${safeCategory} · ${safeAuthor} · Cập nhật ${safeDate}</div>
  ${safeContentHtml}
</body>
</html>`;
}
