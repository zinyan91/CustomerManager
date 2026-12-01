import { describe, expect, it } from 'vitest';
import { extractToc, renderBlogMarkdown } from '../markdown';
import { REPORT_192_CONTENT, REPORT_192_SLUG, SEED_BLOG_POSTS } from '../seedPosts';
import { filterBlogPosts, parseTagsInput, toBlogSlug } from '../slug';

describe('Blog nghiệp vụ & Bài đối soát QĐ 192', () => {
  it('tạo slug tiếng Việt chuẩn và phân tích thẻ tag không trùng', () => {
    expect(toBlogSlug('Đối soát Quy chế Bảo đảm 192/2026!')).toBe('doi-soat-quy-che-bao-dam-192-2026');
    expect(parseTagsInput('TSBĐ, LTV, tsbđ , QĐ 192')).toEqual(['TSBĐ', 'LTV', 'QĐ 192']);
  });

  it('renderBlogMarkdown chuyển heading, bảng và chặn XSS script', () => {
    const md = `## Mục 1\n\n| Cột A | Cột B |\n| --- | --- |\n| **Dữ liệu** | <script>alert(1)</script> |`;
    const html = renderBlogMarkdown(md);
    expect(html).toContain('<h2 id="muc-1"');
    expect(html).toContain('<table class="table-fintech">');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>');
  });

  it('bài đối soát QĐ 192 có đủ 7 phần, 27 điểm thay đổi và 37 điều trong mục lục', () => {
    expect(SEED_BLOG_POSTS[0].slug).toBe(REPORT_192_SLUG);
    const toc = extractToc(REPORT_192_CONTENT);
    const titles = toc.map((t) => t.text);
    expect(titles.some((t) => t.includes('PHẦN I.'))).toBe(true);
    expect(titles.some((t) => t.includes('PHẦN II.'))).toBe(true);
    expect(titles.some((t) => t.includes('PHẦN III.'))).toBe(true);
    expect(titles.some((t) => t.includes('PHẦN IV.'))).toBe(true);
    expect(titles.some((t) => t.includes('PHẦN V.'))).toBe(true);
    expect(titles.some((t) => t.includes('PHẦN VI.'))).toBe(true);
    expect(titles.some((t) => t.includes('PHẦN VII.'))).toBe(true);
    expect(REPORT_192_CONTENT).toContain('| 27 | **Phụ lục 02: LTV Máy móc thiết bị');
    expect(REPORT_192_CONTENT).toContain('**Điều 37 (Điều khoản thi hành & phân cấp TGĐ)**');
  });

  it('filterBlogPosts sắp xếp bài ghim lên trước và lọc theo từ khóa không dấu', () => {
    const posts = [
      { ...SEED_BLOG_POSTS[0], id: 'p1', isPinned: false, updatedAt: '2026-12-01T00:00:00Z' },
      { ...SEED_BLOG_POSTS[0], id: 'p2', title: 'Ghi chú nội bộ', summary: 'Ghi chú ngắn', category: 'Nghiệp vụ', tags: [], isPinned: true, updatedAt: '2026-11-01T00:00:00Z' },
    ];
    expect(filterBlogPosts(posts, '', 'all').map((p) => p.id)).toEqual(['p2', 'p1']);
    expect(filterBlogPosts(posts, 'quy che 192', 'all').map((p) => p.id)).toEqual(['p1']);
  });
});
