export const MAX_PAYLOAD_BYTES = 14 * 1024 * 1024;
export const BODY_TIMEOUT_MS = 20_000;

export class PayloadError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'PayloadError';
    this.status = status;
  }
}

export function readPayload(req, signal, { maxBytes = MAX_PAYLOAD_BYTES, timeoutMs = BODY_TIMEOUT_MS } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new PayloadError(408, 'Yêu cầu Antigravity đã bị hủy hoặc quá hạn đọc dữ liệu.'));
      return;
    }

    const contentLength = Number(req.headers?.['content-length']);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      reject(new PayloadError(413, 'Yêu cầu Antigravity vượt giới hạn 14 MB.'));
      return;
    }

    const chunks = [];
    let bytes = 0;
    let settled = false;

    const cleanup = () => {
      clearTimeout(timer);
      req.off('data', onData);
      req.off('end', onEnd);
      req.off('error', onError);
      req.off('aborted', onAborted);
      signal?.removeEventListener('abort', onSignalAbort);
    };

    const fail = (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    const onData = (chunk) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      bytes += buf.length;
      if (bytes > maxBytes) {
        req.pause?.();
        fail(new PayloadError(413, 'Yêu cầu Antigravity vượt giới hạn 14 MB.'));
        return;
      }
      chunks.push(buf);
    };

    const onEnd = () => {
      if (settled) return;
      settled = true;
      cleanup();
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(new PayloadError(400, 'Dữ liệu yêu cầu Antigravity không hợp lệ.'));
          return;
        }
        resolve(parsed);
      } catch {
        reject(new PayloadError(400, 'Nội dung JSON gửi tới Antigravity không hợp lệ.'));
      }
    };

    const onError = (cause) => {
      fail(new PayloadError(400, cause?.message || 'Không đọc được nội dung yêu cầu.'));
    };

    const onAborted = () => {
      fail(new PayloadError(408, 'Kết nối gửi dữ liệu tới Antigravity bị ngắt giữa chừng.'));
    };

    const onSignalAbort = () => {
      req.pause?.();
      fail(new PayloadError(408, 'Yêu cầu Antigravity đã bị hủy hoặc quá hạn đọc dữ liệu.'));
    };

    const timer = setTimeout(() => {
      req.pause?.();
      fail(new PayloadError(408, 'Quá thời gian đọc nội dung yêu cầu Antigravity.'));
    }, timeoutMs);
    timer.unref?.();

    req.on('data', onData);
    req.on('end', onEnd);
    req.on('error', onError);
    req.on('aborted', onAborted);
    signal?.addEventListener('abort', onSignalAbort, { once: true });
  });
}
