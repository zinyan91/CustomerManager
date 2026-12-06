import { useCallback, useEffect, useState } from 'react';
import type { AiMemoryItem } from '../types/ai';
import { addUserMemory, clearUserMemories, loadUserMemories, removeUserMemory } from '../lib/ai/userMemory';

export function useAiMemories(userId: string | null) {
  const [memories, setMemories] = useState<AiMemoryItem[]>(() => loadUserMemories(userId));

  useEffect(() => {
    setMemories(loadUserMemories(userId));
  }, [userId]);

  const addMemory = useCallback(
    (content: string) => {
      const next = addUserMemory(userId, content, 'user');
      setMemories(next);
    },
    [userId]
  );

  const removeMemory = useCallback(
    (id: string) => {
      const { items } = removeUserMemory(userId, id);
      setMemories(items);
    },
    [userId]
  );

  const clearMemories = useCallback(() => {
    clearUserMemories(userId);
    setMemories([]);
  }, [userId]);

  return {
    memories,
    setMemories,
    addMemory,
    removeMemory,
    clearMemories,
  };
}
