export const BLOG_CATEGORIES = [
  'Chính sách TSBĐ',
  'Lãi suất & Phí',
  'Tín dụng',
  'Vận hành & Pháp chế',
  'Nghiệp vụ',
] as const;

export type BlogCategory = (typeof BLOG_CATEGORIES)[number];

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  category: string;
  summary: string;
  content: string;
  tags: string[];
  isPinned: boolean;
  authorId: string | null;
  authorName: string;
  createdAt: string;
  updatedAt: string;
  isSeedOnly?: boolean;
}

export interface BlogPostDraft {
  title: string;
  category: string;
  summary: string;
  content: string;
  tags: string[];
  isPinned: boolean;
}
