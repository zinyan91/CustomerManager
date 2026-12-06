import type { AiMemoryItem } from '../../types/ai';
import { foldSearch } from '../textFold';

export const memoriesKey = (userId: string) => `cm_ai_memories_v1:${userId}`;

export const MAX_MEMORIES = 50;
export const MAX_MEMORY_CHARS = 400;

function readRaw(key: string): AiMemoryItem[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is AiMemoryItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as AiMemoryItem).id === 'string' &&
        typeof (item as AiMemoryItem).content === 'string' &&
        (item as AiMemoryItem).content.trim().length > 0
    );
  } catch {
    return [];
  }
}

function writeRaw(key: string, items: readonly AiMemoryItem[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Bỏ qua khi localStorage bị chặn hoặc đầy dung lượng
  }
}

function normalizeMemoryText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_MEMORY_CHARS);
}

export function loadUserMemories(userId: string | null): AiMemoryItem[] {
  return userId ? readRaw(memoriesKey(userId)) : [];
}

export function addUserMemory(
  userId: string | null,
  rawContent: string,
  source: 'user' | 'ai' = 'user'
): AiMemoryItem[] {
  if (!userId) return [];
  const current = loadUserMemories(userId);
  const content = normalizeMemoryText(rawContent);
  if (!content) return current;

  const now = new Date().toISOString();
  const normalized = foldSearch(content);
  const existingIdx = current.findIndex((item) => foldSearch(item.content) === normalized);

  let next: AiMemoryItem[];
  if (existingIdx >= 0) {
    const updated: AiMemoryItem = {
      ...current[existingIdx],
      content,
      source,
      updatedAt: now,
    };
    next = [updated, ...current.filter((_, idx) => idx !== existingIdx)];
  } else {
    const created: AiMemoryItem = {
      id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      content,
      source,
      createdAt: now,
      updatedAt: now,
    };
    next = [created, ...current].slice(0, MAX_MEMORIES);
  }

  writeRaw(memoriesKey(userId), next);
  return next;
}

export function removeUserMemory(
  userId: string | null,
  idOrQuery: string
): { items: AiMemoryItem[]; removedCount: number } {
  if (!userId) return { items: [], removedCount: 0 };
  const current = loadUserMemories(userId);
  const clean = idOrQuery.trim();
  if (!clean) return { items: current, removedCount: 0 };

  const byId = current.filter((item) => item.id !== clean);
  if (byId.length < current.length) {
    writeRaw(memoriesKey(userId), byId);
    return { items: byId, removedCount: current.length - byId.length };
  }

  const queryNorm = foldSearch(clean);
  if (!queryNorm) return { items: current, removedCount: 0 };
  const byQuery = current.filter((item) => !foldSearch(item.content).includes(queryNorm));
  const removedCount = current.length - byQuery.length;
  if (removedCount > 0) {
    writeRaw(memoriesKey(userId), byQuery);
  }
  return { items: byQuery, removedCount };
}

export function clearUserMemories(userId: string | null): void {
  if (!userId) return;
  try {
    localStorage.removeItem(memoriesKey(userId));
  } catch {
    // Bỏ qua khi localStorage bị chặn
  }
}

export function formatUserMemoriesPrompt(items: readonly AiMemoryItem[]): string {
  if (!items || items.length === 0) return '';
  const lines = [
    '=== [BỘ NHỚ DÀI HẠN CỦA NGƯỜI DÙNG] ===',
    '(Các ghi chú, thông tin cá nhân và quy ước trả lời được lưu xuyên suốt các đoạn chat. Áp dụng tự nhiên khi phù hợp, không cần lặp lại máy móc.)',
  ];
  items.forEach((item, idx) => {
    lines.push(`${idx + 1}. ${item.content}`);
  });
  lines.push('=== [HẾT BỘ NHỚ DÀI HẠN] ===');
  return lines.join('\n');
}
