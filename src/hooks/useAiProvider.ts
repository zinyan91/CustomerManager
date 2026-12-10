import { useEffect, useState } from 'react';
import { getAiChatProvider, type AiProviderStatus } from '../lib/api/aiConfigApi';

export function useAiProvider(userId: string | null, enabled = true): { status?: AiProviderStatus; error?: string } {
  const [result, setResult] = useState<{ userId: string; status?: AiProviderStatus; error?: string }>();
  useEffect(() => {
    if (!userId || !enabled) return;
    let active = true;
    getAiChatProvider().then((status) => {
      if (active) setResult({ userId, status });
    }).catch((error: unknown) => {
      if (active) setResult({ userId, error: error instanceof Error ? error.message : String(error) });
    });
    return () => { active = false; };
  }, [userId, enabled]);
  return result?.userId === userId ? result : {};
}
