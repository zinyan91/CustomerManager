import { supabase } from '../supabase';
import { allPages } from './paging';
import type { BlogPost, BlogPostDraft } from '../blog/types';
import { toBlogSlug } from '../blog/slug';

interface BlogPostRow {
  Id: string;
  Slug: string;
  Title: string;
  Category: string;
  Summary: string;
  Content: string;
  Tags: string[] | null;
  IsPinned: boolean;
  AuthorId: string | null;
  AuthorName: string;
  CreatedAt: string;
  UpdatedAt: string;
}

function mapBlogPost(row: BlogPostRow): BlogPost {
  return {
    id: row.Id,
    slug: row.Slug,
    title: row.Title,
    category: row.Category,
    summary: row.Summary,
    content: row.Content,
    tags: Array.isArray(row.Tags) ? row.Tags : [],
    isPinned: Boolean(row.IsPinned),
    authorId: row.AuthorId,
    authorName: row.AuthorName,
    createdAt: row.CreatedAt,
    updatedAt: row.UpdatedAt,
  };
}

export function isMissingBlogTableError(err: unknown): boolean {
  const code = typeof err === 'object' && err !== null && 'code' in err
    ? String((err as { code?: unknown }).code ?? '')
    : '';
  if (code === '42P01' || code === 'PGRST205') return true;
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /\b(42P01|PGRST205)\b|Could not find the table|does not exist/i.test(msg);
}

export async function fetchBlogPostsAPI(): Promise<BlogPost[]> {
  let errorCode: string | undefined;
  try {
    const data = await allPages<BlogPostRow>(async (from, to) => {
      const res = await supabase
        .from('BlogPosts')
        .select('*')
        .order('IsPinned', { ascending: false })
        .order('UpdatedAt', { ascending: false })
        .order('Id', { ascending: true })
        .range(from, to);
      if (res.error && 'code' in res.error && res.error.code) {
        errorCode = String(res.error.code);
      }
      return res;
    });
    return data.map(mapBlogPost);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const wrapped = new Error(`Không nạp được danh sách bài viết: ${message}`) as Error & { code?: string };
    if (errorCode) wrapped.code = errorCode;
    throw wrapped;
  }
}

export async function createBlogPostAPI(draft: BlogPostDraft, authorName: string): Promise<BlogPost> {
  const slug = `${toBlogSlug(draft.title)}-${Date.now().toString(36)}`;
  const { data, error } = await supabase
    .from('BlogPosts')
    .insert({
      Slug: slug,
      Title: draft.title.trim(),
      Category: draft.category.trim() || 'Nghiệp vụ',
      Summary: draft.summary.trim(),
      Content: draft.content,
      Tags: draft.tags,
      IsPinned: draft.isPinned,
      AuthorName: authorName.trim() || 'Cán bộ nghiệp vụ',
    })
    .select('*')
    .single();
  if (error) throw new Error(`Không lưu được bài viết mới: ${error.message}`);
  return mapBlogPost(data as BlogPostRow);
}

export async function updateBlogPostAPI(id: string, draft: BlogPostDraft): Promise<BlogPost> {
  const { data, error } = await supabase
    .from('BlogPosts')
    .update({
      Title: draft.title.trim(),
      Category: draft.category.trim() || 'Nghiệp vụ',
      Summary: draft.summary.trim(),
      Content: draft.content,
      Tags: draft.tags,
      IsPinned: draft.isPinned,
    })
    .eq('Id', id)
    .select('*');
  if (error) throw new Error(`Không cập nhật được bài viết: ${error.message}`);
  if (!data || data.length === 0) {
    throw new Error('Không cập nhật được bài viết: bạn không có quyền sửa hoặc bài viết không còn tồn tại.');
  }
  return mapBlogPost(data[0] as BlogPostRow);
}

export async function deleteBlogPostAPI(id: string): Promise<void> {
  const { data, error } = await supabase.from('BlogPosts').delete().eq('Id', id).select('Id');
  if (error) throw new Error(`Không xóa được bài viết: ${error.message}`);
  if (!data || data.length === 0) {
    throw new Error('Không xóa được bài viết: bạn không có quyền xóa hoặc bài viết đã bị xóa trước đó.');
  }
}
