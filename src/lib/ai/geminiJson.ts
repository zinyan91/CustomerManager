import type { AiAttachment } from '../../types/ai';
import { FALLBACK_AI_MODELS } from './geminiClient';
import { parseProxyErrorPayload, resolveGeminiProxyEndpoint } from './geminiProxyClient';

const DEFAULT_TIMEOUT_MS = 90_000;
const UNAVAILABLE_RETRY_DELAY_MS = 1500;

interface JsonRequest {
  attachment: AiAttachment;
  prompt: string;
  model: string;
  /** Mở đầu thông báo lỗi khi mọi mô hình đều hỏng, vd "Không đọc được văn bản bằng AI". */
  errorPrefix: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

class FatalProxyError extends Error {}

/**
 * Gửi một tệp (PDF hoặc ảnh) kèm câu lệnh cho Gemini qua Edge Function proxy và lấy về chuỗi JSON thô.
 * Thử lần lượt các mô hình dự phòng; dừng ngay và ném lỗi tiếng Việt khi chưa kích hoạt khóa hoặc lỗi phiên đăng nhập.
 */
export async function generateJsonFromAttachment({
  attachment,
  prompt,
  model,
  errorPrefix,
  fetchFn = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: JsonRequest): Promise<string> {
  const payload = {
    contents: [
      {
        role: 'user',
        parts: [
          { text: prompt },
          // Word, Excel đã được đổi thành chữ ở trình duyệt (Gemini không nhận trực tiếp); PDF và ảnh gửi nguyên tệp
          attachment.textData
            ? { text: `Nội dung tệp "${attachment.name}":\n${attachment.textData}` }
            : { inline_data: { mime_type: attachment.mimeType, data: attachment.base64Data } },
        ],
      },
    ],
    generationConfig: { temperature: 0, responseMimeType: 'application/json' },
  };

  let lastError = 'AI không phản hồi.';
  const candidates = Array.from(new Set([model, ...FALLBACK_AI_MODELS]));
  let unavailableModel: string | undefined;
  for (let attempt = 0; attempt <= candidates.length; attempt += 1) {
    const retry = attempt === candidates.length;
    const candidate = retry ? unavailableModel : candidates[attempt];
    if (!candidate) break;
    if (retry) await new Promise<void>(resolve => setTimeout(resolve, UNAVAILABLE_RETRY_DELAY_MS));
    try {
      const endpoint = await resolveGeminiProxyEndpoint(candidate, 'generateContent').catch((err) => {
        throw new FatalProxyError(err instanceof Error ? err.message : 'Phiên đăng nhập không hợp lệ.');
      });

      const res = await fetchFn(endpoint.url, {
        method: 'POST',
        headers: endpoint.headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!res.ok) {
        const rawText = await res.text().catch(() => '');
        const { code: errorCode, message: detail } = parseProxyErrorPayload(rawText);
        if (res.status === 428 || errorCode === 'GEMINI_NOT_CONFIGURED') {
          throw new FatalProxyError(
            'Chưa kích hoạt khóa Gemini nên AI không đọc được tệp. Master Admin vào Quản trị → Trợ lý AI để nhập khóa.',
          );
        }
        if (res.status === 401 && errorCode === 'AUTH_REQUIRED') {
          throw new FatalProxyError(detail || 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Hãy đăng nhập lại.');
        }
        if (res.status === 404 && res.headers.get('X-Gemini-Upstream') !== '1' && errorCode === 'NOT_FOUND') {
          throw new FatalProxyError('Chưa triển khai Edge Function "gemini-proxy" trên Supabase.');
        }
        if (res.status === 503) {
          unavailableModel ??= candidate;
          lastError = 'Dịch vụ AI tạm thời không sẵn sàng (503). Hãy thử quét lại sau ít phút.';
        } else {
          lastError = `AI từ chối yêu cầu (${res.status}).`;
        }
        continue;
      }

      const json = await res.json();
      return json?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
    } catch (err) {
      if (err instanceof FatalProxyError) {
        throw new Error(err.message);
      }
      lastError = err instanceof Error ? err.message : lastError;
      // Thử model tiếp theo
    }
  }
  throw new Error(`${errorPrefix}: ${lastError}`);
}
