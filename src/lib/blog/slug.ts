import type { BlogPost } from './types';

function stripAccents(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

export function toBlogSlug(title: string): string {
  const base = stripAccents(title)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  return base || `bai-viet-${Date.now()}`;
}

export function parseTagsInput(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(',')) {
    const clean = part.trim();
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      out.push(clean);
    }
  }
  return out;
}

export function filterBlogPosts(
  posts: readonly BlogPost[],
  query: string,
  category: string,
): BlogPost[] {
  const tokens = stripAccents(query.trim()).split(/\s+/).filter(Boolean);
  const cat = category.trim();
  return [...posts]
    .filter((p) => (!cat || cat === 'all' ? true : p.category === cat))
    .filter((p) => {
      if (tokens.length === 0) return true;
      const hay = stripAccents(`${p.title} ${p.summary} ${p.category} ${p.tags.join(' ')} ${p.authorName}`);
      return tokens.every((t) => hay.includes(t));
    })
    .sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}
