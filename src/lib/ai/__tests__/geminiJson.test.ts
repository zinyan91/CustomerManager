import { describe, expect, it, vi } from 'vitest';
import { generateJsonFromAttachment } from '../geminiJson';

vi.mock('../geminiProxyClient', async importOriginal => ({
  ...await importOriginal<typeof import('../geminiProxyClient')>(),
  resolveGeminiProxyEndpoint: async (model: string) => ({ url: `https://proxy.test/${model}`, headers: {} }),
}));

const request = {
  attachment: { id: 'pdf', name: 'dinh-gia.pdf', mimeType: 'application/pdf', size: 3, base64Data: 'cGRm' },
  prompt: 'Đọc PDF',
  model: 'gemini-3.6-flash',
  errorPrefix: 'Không đọc được hồ sơ bằng AI',
};
const unavailable = () => new Response(null, { status: 503 });
const success = () => Response.json({ candidates: [{ content: { parts: [{ text: '{}' }] } }] });

describe('generateJsonFromAttachment', () => {
  it('cho tệp tiếp theo đọc khi một trong hai lượt kết thúc, kể cả khi lỗi', async () => {
    const finish: ((response: Response) => void)[] = [];
    const fetchFn = vi.fn(() => new Promise<Response>(resolve => finish.push(resolve)));
    const batch = Promise.allSettled(Array.from({ length: 4 }, () => generateJsonFromAttachment({ ...request, fetchFn })));
    await vi.waitFor(() => expect(finish).toHaveLength(2));
    finish[1](new Response(null, { status: 413 }));
    await vi.waitFor(() => expect(finish).toHaveLength(3));
    finish[2](success());
    await vi.waitFor(() => expect(finish).toHaveLength(4));
    finish[0](success());
    finish[3](success());
    expect((await batch).map(row => row.status)).toEqual(['fulfilled', 'rejected', 'fulfilled', 'fulfilled']);
  });
  it('dừng ngay khi tệp vượt giới hạn, báo đúng HTTP 413', async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response(null, { status: 413 }));
    await expect(generateJsonFromAttachment({ ...request, fetchFn })).rejects.toThrow('HTTP 413');
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('chờ tối đa 120 giây cho tất cả model khi quét với cấu hình mặc định', async () => {
    vi.useFakeTimers();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation(ms => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(new DOMException('Timed out', 'TimeoutError')), ms);
      return controller.signal;
    });
    try {
      const fetchFn = vi.fn((_url: RequestInfo | URL, { signal }: RequestInit = {}) =>
        new Promise<Response>((_, reject) => signal!.addEventListener('abort', () => reject(signal!.reason))));
      const outcome = expect(generateJsonFromAttachment({ ...request, fetchFn })).rejects.toThrow('đọc tệp quá hạn chờ');
      await vi.advanceTimersByTimeAsync(120_000);
      await outcome;
      expect(timeout.mock.calls).toEqual([[90_000], [30_000]]);
      expect(fetchFn).toHaveBeenCalledTimes(2);
    } finally {
      timeout.mockRestore();
      vi.useRealTimers();
    }
  });

  it('ưu tiên model dự phòng trước khi thử lại model trả 503', async () => {
    const fetchFn = vi.fn().mockImplementationOnce(unavailable).mockImplementationOnce(success);
    await expect(generateJsonFromAttachment({ ...request, fetchFn })).resolves.toBe('{}');
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it.each([true, false])('chỉ thử lại một lần sau khi tất cả model trả 503, phục hồi=%s', async recovered => {
    vi.useFakeTimers();
    try {
      const fetchFn = vi.fn().mockImplementation(unavailable);
      if (recovered) fetchFn.mockImplementationOnce(unavailable).mockImplementationOnce(unavailable).mockImplementationOnce(unavailable).mockImplementationOnce(success);
      const pending = generateJsonFromAttachment({ ...request, fetchFn });
      const result = recovered
        ? expect(pending).resolves.toBe('{}')
        : expect(pending).rejects.toThrow('Dịch vụ AI tạm thời không sẵn sàng (503)');
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchFn).toHaveBeenCalledTimes(3);
      await vi.advanceTimersByTimeAsync(1500);
      await result;
      expect(fetchFn).toHaveBeenCalledTimes(4);
      expect(fetchFn.mock.calls[3][0]).toBe(fetchFn.mock.calls[0][0]);
    } finally {
      vi.useRealTimers();
    }
  });
});
