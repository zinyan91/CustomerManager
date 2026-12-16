import type { ModelPart, TurnChunk } from './toolLoop';

async function readWithTimeout(reader: ReadableStreamDefaultReader<Uint8Array>, timeoutMs: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      reader.read(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new DOMException('Gemini stream stalled', 'TimeoutError')), timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export async function* readGeminiTurn(response: Response, firstWaitMs: number, idleMs: number): AsyncGenerator<TurnChunk> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  const firstDeadline = Date.now() + firstWaitMs;
  let started = false;
  let buffer = '';
  const parts: ModelPart[] = [];

  try {
    while (true) {
      const wait = started ? idleMs : firstDeadline - Date.now();
      if (wait <= 0) throw new DOMException('Gemini stream stalled', 'TimeoutError');
      const { done, value } = await readWithTimeout(reader, wait);
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = done ? '' : (lines.pop() ?? '');
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const data = trimmed.slice(5).trim();
        if (data === '[DONE]') {
          yield { parts };
          return;
        }
        const event = JSON.parse(data);
        if (event.error) throw new Error('Gemini báo lỗi trong luồng phản hồi.');
        const chunkParts = event.candidates?.[0]?.content?.parts;
        if (!Array.isArray(chunkParts)) continue;
        for (const part of chunkParts as ModelPart[]) {
          parts.push(part);
          if (typeof part.text === 'string' && part.text && part.thought !== true) {
            started = true;
            yield { text: part.text };
          }
        }
      }
      if (done) break;
    }
    yield { parts };
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
