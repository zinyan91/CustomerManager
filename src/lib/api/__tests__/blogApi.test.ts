import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockState = vi.hoisted(() => ({
  rangeCalls: [] as [number, number][],
  handler: null as ((from: number, to: number) => Promise<{ data: unknown[] | null; error: { message: string; code?: string } | null }>) | null,
}));

vi.mock('../../supabase', () => ({
  supabase: {
    from: () => {
      const chain = {
        select: () => chain,
        order: () => chain,
        range: (from: number, to: number) => {
          mockState.rangeCalls.push([from, to]);
          return mockState.handler
            ? mockState.handler(from, to)
            : Promise.resolve({ data: [], error: null });
        },
      };
      return chain;
    },
  },
}));

import { fetchBlogPostsAPI, isMissingBlogTableError } from '../blogApi';

function makeRow(index: number) {
  return {
    Id: `post-${index}`,
    Slug: `post-${index}`,
    Title: `Bài viết ${index}`,
    Category: 'Nghiệp vụ',
    Summary: '',
    Content: 'Nội dung',
    Tags: [],
    IsPinned: false,
    AuthorId: 'u1',
    AuthorName: 'Cán bộ',
    CreatedAt: '2026-01-01T00:00:00Z',
    UpdatedAt: '2026-01-01T00:00:00Z',
  };
}

describe('isMissingBlogTableError', () => {
  it('nhận diện đúng các lỗi thiếu bảng BlogPosts', () => {
    expect(isMissingBlogTableError(new Error('relation "public.BlogPosts" does not exist'))).toBe(true);
    expect(isMissingBlogTableError(new Error("Could not find the table 'public.BlogPosts' in the schema cache"))).toBe(true);
    expect(isMissingBlogTableError(new Error('PGRST205: table missing'))).toBe(true);
    expect(isMissingBlogTableError(new Error('42P01'))).toBe(true);
    expect(isMissingBlogTableError({ code: '42P01', message: 'missing' })).toBe(true);
    expect(isMissingBlogTableError({ code: 'PGRST205', message: 'missing' })).toBe(true);
  });

  it('không nhận nhầm lỗi RLS hay quyền truy cập thành thiếu migration 85', () => {
    expect(isMissingBlogTableError(new Error('new row violates row-level security policy for table "BlogPosts"'))).toBe(false);
    expect(isMissingBlogTableError(new Error('permission denied for table BlogPosts'))).toBe(false);
    expect(isMissingBlogTableError({ code: '42501', message: 'permission denied for table "BlogPosts"' })).toBe(false);
    expect(isMissingBlogTableError(new Error('Failed to fetch'))).toBe(false);
  });
});

describe('fetchBlogPostsAPI', () => {
  beforeEach(() => {
    mockState.rangeCalls = [];
    mockState.handler = null;
  });

  it('đọc đủ nhiều trang qua allPages khi vượt 1000 bài viết', async () => {
    mockState.handler = async (from) => {
      if (from === 0) {
        return { data: Array.from({ length: 1000 }, (_, i) => makeRow(i)), error: null };
      }
      return { data: [makeRow(1000), makeRow(1001)], error: null };
    };

    const posts = await fetchBlogPostsAPI();
    expect(posts).toHaveLength(1002);
    expect(mockState.rangeCalls).toEqual([[0, 999], [1000, 1999]]);
    expect(posts[1001].id).toBe('post-1001');
  });

  it('giữ nguyên mã lỗi để phân biệt RLS với thiếu bảng', async () => {
    mockState.handler = async () => ({
      data: null,
      error: { code: '42501', message: 'permission denied for table "BlogPosts"' },
    });
    let rlsErr: unknown;
    try {
      await fetchBlogPostsAPI();
    } catch (err) {
      rlsErr = err;
    }
    expect(rlsErr).toBeInstanceOf(Error);
    expect(isMissingBlogTableError(rlsErr)).toBe(false);

    mockState.handler = async () => ({
      data: null,
      error: { code: 'PGRST205', message: 'schema cache miss' },
    });
    let missingErr: unknown;
    try {
      await fetchBlogPostsAPI();
    } catch (err) {
      missingErr = err;
    }
    expect(missingErr).toBeInstanceOf(Error);
    expect(isMissingBlogTableError(missingErr)).toBe(true);
  });
});
