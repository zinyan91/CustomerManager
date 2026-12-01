import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../context/ConfirmContext';
import {
  createBlogPostAPI,
  deleteBlogPostAPI,
  fetchBlogPostsAPI,
  isMissingBlogTableError,
  updateBlogPostAPI,
} from '../lib/api/blogApi';
import { SEED_BLOG_POSTS } from '../lib/blog/seedPosts';
import { filterBlogPosts } from '../lib/blog/slug';
import type { BlogPost, BlogPostDraft } from '../lib/blog/types';

export type BlogViewMode = 'list' | 'read' | 'edit';

export function useBlogController() {
  const { user, fullName, isAdmin } = useAuth();
  const confirm = useConfirm();

  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [mode, setMode] = useState<BlogViewMode>('list');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingPost, setEditingPost] = useState<BlogPost | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const list = await fetchBlogPostsAPI();
      if (list.length === 0) {
        setPosts([...SEED_BLOG_POSTS]);
      } else {
        setPosts(list);
      }
    } catch (err) {
      if (isMissingBlogTableError(err)) {
        // Bảng BlogPosts chưa áp migration: giữ bài đối soát mẫu để đọc ngay nhưng báo rõ trạng thái DB.
        setPosts([...SEED_BLOG_POSTS]);
        setLoadError('Chưa áp migration 85 (bảng BlogPosts) trên Supabase — hiện chỉ đọc được bài mẫu, chưa lưu bài viết mới lên máy chủ.');
      } else {
        setPosts([]);
        setLoadError(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => filterBlogPosts(posts, query, category), [posts, query, category]);
  const selectedPost = useMemo(
    () => posts.find((p) => p.id === selectedId) ?? filtered[0] ?? null,
    [posts, selectedId, filtered],
  );

  const canModify = useCallback(
    (post: BlogPost) => !post.isSeedOnly && (isAdmin || (!!user?.id && post.authorId === user.id)),
    [isAdmin, user?.id],
  );

  const openRead = (id: string) => {
    setSelectedId(id);
    setMode('read');
    setActionError(null);
  };

  const openNew = () => {
    setEditingPost(null);
    setMode('edit');
    setActionError(null);
  };

  const openEdit = (post: BlogPost) => {
    setEditingPost(post);
    setMode('edit');
    setActionError(null);
  };

  const savePost = async (draft: BlogPostDraft): Promise<boolean> => {
    setSaving(true);
    setActionError(null);
    try {
      const saved = editingPost && !editingPost.isSeedOnly
        ? await updateBlogPostAPI(editingPost.id, draft)
        : await createBlogPostAPI(draft, fullName || user?.email || 'Cán bộ nghiệp vụ');
      setPosts((prev) => {
        const cleanPrev = prev.filter((p) => p.id !== saved.id);
        return [saved, ...cleanPrev];
      });
      setSelectedId(saved.id);
      setEditingPost(null);
      setMode('read');
      return true;
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const deletePost = async (post: BlogPost) => {
    if (post.isSeedOnly) return;
    const ok = await confirm({
      title: 'Xóa bài viết',
      message: `Xóa bài viết "${post.title}"?`,
      confirmText: 'Xóa bài viết',
      tone: 'danger',
    });
    if (!ok) return;
    setActionError(null);
    try {
      await deleteBlogPostAPI(post.id);
      setPosts((prev) => {
        const next = prev.filter((p) => p.id !== post.id);
        return next.length > 0 ? next : [...SEED_BLOG_POSTS];
      });
      setMode('list');
      setSelectedId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  return {
    posts,
    filtered,
    loading,
    loadError,
    actionError,
    setActionError,
    saving,
    query,
    setQuery,
    category,
    setCategory,
    mode,
    setMode,
    selectedPost,
    editingPost,
    canModify,
    reload: load,
    openRead,
    openNew,
    openEdit,
    savePost,
    deletePost,
  };
}
