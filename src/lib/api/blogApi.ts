import { supabase } from '../supabase';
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
  const msg = err instanceof Error ? err.message : String(err);
  return /BlogPosts|PGRST205|42P01|does not exist/i.test(msg);
}

export async function fetchBlogPostsAPI(): Promise<BlogPost[]> {
  const { data, error } = await supabase
    .from('BlogPosts')
    .select('*')
    .order('IsPinned', { ascending: false })
    .order('UpdatedAt', { ascending: false });
  if (error) throw new Error(`Không nạp được danh sách bài viết: ${error.message}`);
  return (data as BlogPostRow[]).map(mapBlogPost);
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
    .select('*')
    .single();
  if (error) throw new Error(`Không cập nhật được bài viết: ${error.message}`);
  return mapBlogPost(data as BlogPostRow);
}

export async function deleteBlogPostAPI(id: string): Promise<void> {
  const { error } = await supabase.from('BlogPosts').delete().eq('Id', id);
  if (error) throw new Error(`Không xóa được bài viết: ${error.message}`);
}
