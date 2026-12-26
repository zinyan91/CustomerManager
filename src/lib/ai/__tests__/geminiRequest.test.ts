import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import type { AiAttachment, AiChatMessage } from '../../../types/ai';

const authMock = vi.hoisted(() => ({
  getSession: vi.fn(),
}));

vi.mock('../../supabase', () => ({
  supabase: {
    auth: {
      getSession: authMock.getSession,
    },
  },
}));

import { AiUnavailableError, MSG_GEMINI_NOT_CONFIGURED, buildContents, describeGeminiFailure, resetModelMemory, streamGeminiContent, thinkingConfigFor, reasoningDepthFor, SYSTEM_INSTRUCTION, orderCandidateModels, SLOW_MODEL_PENALTY_MS, DEFAULT_AI_MODEL, FALLBACK_AI_MODELS, AVAILABLE_AI_MODELS, type ModelAttempt } from '../geminiClient';
import { mentionsCustomers } from '../systemContext';

const msg = (id: string, role: AiChatMessage['role'], content: string, attachments?: AiAttachment[]): AiChatMessage => ({
  id, role, content, createdAt: '', attachments,
});
const att = (name: string): AiAttachment => ({ id: name, name, mimeType: 'application/pdf', size: 1, base64Data: 'QQ==' });

describe('buildContents', () => {
  it('tệp văn bản gắn vào tin người dùng cuối, không vào tin cũ hay tin của AI', () => {
    const out = buildContents(
      [msg('1', 'user', 'câu 1'), msg('2', 'assistant', 'trả lời'), msg('3', 'user', 'câu 2')],
      [att('van-ban.pdf')]
    );
    expect(out.map((c) => c.role)).toEqual(['user', 'model', 'user']);
    expect(out[0].parts).toEqual([{ text: 'câu 1' }]);
    expect(out[2].parts).toEqual([{ text: 'câu 2' }, { text: 'Tệp PDF "van-ban.pdf"' }, { inline_data: { mime_type: 'application/pdf', data: 'QQ==' } }]);
  });

  it('giữ tệp người dùng tự đính kèm và thêm tệp văn bản phía sau', () => {
    const out = buildContents([msg('1', 'user', 'hỏi', [att('tu-tai-len.pdf')])], [att('van-ban.pdf')]);
    expect(out[0].parts).toHaveLength(5);
    expect(out[0].parts[1]).toEqual({ text: 'Tệp PDF "tu-tai-len.pdf"' });
    expect(out[0].parts[3]).toEqual({ text: 'Tệp PDF "van-ban.pdf"' });
  });

  it('không có tệp bổ sung thì giữ nguyên như cũ; tin rỗng có chữ đệm', () => {
    expect(buildContents([msg('1', 'user', '  ')])[0].parts).toEqual([{ text: ' ' }]);
  });

  it('bảng tính, Word đi kèm thành đoạn chữ có tên tệp, không thành tệp nhị phân', () => {
    const sheet: AiAttachment = { id: 's', name: 'bctc.xlsx', mimeType: 'sheet', size: 1, base64Data: '', textData: '100,Tài sản,1' };
    const out = buildContents([msg('1', 'user', 'phân tích', [sheet])]);
    expect(out[0].parts).toEqual([{ text: 'phân tích' }, { text: 'Nội dung tệp đính kèm "bctc.xlsx":' + String.fromCharCode(10) + '100,Tài sản,1' }]);
  });
});

describe('describeGeminiFailure', () => {
  it('mỗi nhóm lỗi nêu đúng lý do và việc cần làm', () => {
    expect(describeGeminiFailure(403)).toContain('Tài khoản chưa được cấp quyền dùng Antigravity.');
    expect(describeGeminiFailure(429)).toContain('hết hạn mức');
    expect(describeGeminiFailure(503)).toContain('quá tải');
    expect(describeGeminiFailure(404)).toContain('không còn dùng được');
    expect(describeGeminiFailure(400, 'Request payload size exceeds the limit')).toContain('Request payload size exceeds the limit');
  });
});

describe('streamGeminiContent khi Gemini không dùng được', () => {
  const user: AiChatMessage[] = [msg('1', 'user', 'Phân tích báo cáo tài chính trong tệp đính kèm')];
  const drain = async () => {
    let out = '';
    for await (const chunk of streamGeminiContent(user, 'ngữ cảnh văn thư', 'gemini-3.8-flash')) out += chunk;
    return out;
  };
  const sse = (text: string) =>
    new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('data: ' + JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }) + '\n\n')); c.close(); } }));

  beforeEach(() => {
    resetModelMemory();
    vi.stubEnv('VITE_SUPABASE_URL', 'https://proj.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');
    authMock.getSession.mockReset().mockResolvedValue({
      data: { session: { access_token: 'jwt-test' } },
      error: null,
    });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('thiếu cấu hình kết nối (428): báo rõ và dừng ngay không thử model dự phòng', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ error: { code: 'AI_NOT_CONFIGURED', message: MSG_GEMINI_NOT_CONFIGURED } }), { status: 428 }),
    );
    vi.stubGlobal('fetch', fetchMock);
    await expect(drain()).rejects.toThrow(MSG_GEMINI_NOT_CONFIGURED);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(calledUrl).toContain('/functions/v1/gemini-proxy?model=gemini-3.8-flash&method=streamGenerateContent');
    expect(calledUrl).not.toContain('key=');
    expect((calledInit.headers as Record<string, string>).Authorization).toBe('Bearer jwt-test');
  });

  it('chưa có phiên đăng nhập: báo hết hạn phiên và không gọi mạng', async () => {
    authMock.getSession.mockResolvedValue({ data: { session: null }, error: null });
    vi.stubGlobal('fetch', vi.fn());
    await expect(drain()).rejects.toThrow(/Phiên đăng nhập đã hết hạn/);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('mọi model trả 429: ném lỗi nêu hạn mức, KHÔNG có câu "Tỷ lệ LTV" hay "Phân tích & Tóm tắt Văn bản"', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 429 })));
    const error = await drain().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AiUnavailableError);
    expect((error as Error).message).toContain('hết hạn mức');
  });

  it('một model báo 404 còn model sau chạy được: dùng model sau, không báo lỗi', async () => {
    let call = 0;
    vi.stubGlobal('fetch', vi.fn(async () => (call++ === 0 ? new Response('{"error":{"message":"no longer available"}}', { status: 404 }) : sse('Xin chào'))));
    expect(await drain()).toBe('Xin chào');
  });

  it('chỉ có lỗi 404 ở mọi model thì báo model không còn dùng được; lỗi khác 404 được ưu tiên báo vì nói đúng nguyên nhân', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })));
    await expect(drain()).rejects.toThrow('Mô hình AI không còn dùng được');
    resetModelMemory();
    let call = 0;
    vi.stubGlobal('fetch', vi.fn(async () => (call++ === 0 ? new Response('{}', { status: 404 }) : new Response('{}', { status: 403 }))));
    await expect(drain()).rejects.toThrow('Tài khoản chưa được cấp quyền dùng Antigravity.');
  });

  it('chỉ gửi bảng và chỉ dẫn phân tích khi Studio đã có số liệu', async () => {
    const send = vi.fn(async (_url: string, _init: RequestInit) => sse('Đã đọc'));
    vi.stubGlobal('fetch', send);
    let reply = '';
    for await (const part of streamGeminiContent([msg('1', 'user', 'KQKD')], undefined, 'gemini-3.8-flash', undefined,
      { kqkdAnalysis: true, tools: false, depth: 'deep' })) reply += part;
    expect(reply).toBe('Đã đọc');
    const body = JSON.parse(String(send.mock.calls[0][1].body));
    expect(body.tools).toBeUndefined();
    expect(body.system_instruction.parts[0].text).toContain('Chỉ dùng dữ liệu trong bảng');
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('gửi định dạng AI Studio với yêu cầu, không áp dụng sang màn khác', async () => {
    const send = vi.fn(async (_url: string, _init: RequestInit) => sse('Đã đọc'));
    vi.stubGlobal('fetch', send);
    for (const path of ['/ai-studio', '/dashboard']) {
      let reply = '';
      for await (const part of streamGeminiContent([msg('1', 'user', 'So sánh')], undefined, 'gemini-3.8-flash', undefined,
        { currentPath: path, studioFormat: 'table', tools: false })) reply += part;
      expect(reply).toBe('Đã đọc');
    }
    const prompts = send.mock.calls.map(([, req]) => JSON.parse(String(req.body)).system_instruction.parts[0].text);
    expect(prompts[0]).toContain('mỗi đối tượng một hàng');
    expect(prompts[1]).not.toContain('mỗi đối tượng một hàng');
  });

  it('báo cáo lạ vẫn gửi dữ liệu và bật suy luận dù câu hỏi không có từ khóa', async () => {
    const send = vi.fn(async (_url: string, _init: RequestInit) => sse('Đã đọc'));
    vi.stubGlobal('fetch', send);
    const textData = 'Trạm,Điện phát,Tự dùng,Điện bán\nA,180,20,160';
    const attachment = { id: 'sheet_new', name: 'z.xlsx', size: 99, mimeType: 'application/xlsx', textData, base64Data: '' };
    let reply = '';
    for await (const part of streamGeminiContent([{ ...msg('1', 'user', 'Xem giúp tôi'), attachments: [attachment] }], undefined, 'gemini-3.8-flash')) reply += part;
    expect(reply).toBe('Đã đọc');
    const request = JSON.parse(String(send.mock.calls[0][1].body));
    expect(request.generationConfig.thinkingConfig.thinkingLevel).toBe('high');
    expect(request.system_instruction.parts[0].text).toContain('báo cáo chưa từng gặp');
    expect(request.contents[0].parts.some((p: { text?: string }) => p.text?.includes(textData))).toBe(true);
  });

  it('cấp công cụ thị trường cho Studio theo quyền và yêu cầu của người dùng', async () => {
    const send = vi.fn(async (_url: string, _init: RequestInit) => sse('Đã đọc'));
    vi.stubGlobal('fetch', send);
    for (const [userRole, question] of [['master_admin','Nếu gửi nửa năm thì sao?'], ['user','Tin mới?'], ['master_admin','Đừng tra Internet']] as const) {
      for await (const part of streamGeminiContent([msg('1','user',question)], undefined, 'gemini-3.8-flash', undefined,
        { currentPath: '/ai-studio', userRole, allowedModules: ['tools'] })) expect(part).toBe('Đã đọc');
    }
    expect(send.mock.calls.map(([, r]) => JSON.stringify(JSON.parse(String(r.body)).tools ?? []).includes('traCuuThiTruong'))).toEqual([true,false,false]);
  });

  it('Studio phân biệt câu hỏi chiến lược và hướng dẫn phần mềm', async () => {
    const bodies: any[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)));
      return sse('Được');
    }));
    for (const question of ['Đề xuất chiến lược kinh doanh từ KPI', 'Mở trang KPI ở đâu?']) {
      for await (const part of streamGeminiContent([msg('1', 'user', question)], undefined, 'gemini-3.8-flash', undefined,
        { currentPath: '/ai-studio', freshAnswers: true })) expect(part).toBe('Được');
    }
    expect(bodies[0].tools).toBeUndefined();
    expect(bodies[0].system_instruction.parts[0].text).toContain('điều gì có thể khiến bạn đổi ý');
    expect(bodies[1].tools).toBeDefined();
  });

  it('chỉ khai báo công cụ tri thức khi câu hỏi là về cách dùng hệ thống', async () => {
    const bodies: any[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)));
      return sse('Được');
    }));
    for await (const _ of streamGeminiContent([msg('1', 'user', 'Nhóm nợ 2 là gì?')], undefined, 'gemini-3.8-flash')) { /* đọc hết */ }
    expect(bodies[0].tools).toBeUndefined();
    expect(bodies[0].system_instruction.parts[0].text).not.toContain('TRI THỨC HỆ THỐNG');
    bodies.length = 0;
    for await (const _ of streamGeminiContent([msg('2', 'user', 'Vì sao lịch trả nợ trên hệ thống bị lệch?')], undefined, 'gemini-3.8-flash')) { /* đọc hết */ }
    expect(bodies[0].tools).toBeDefined();
  });

  it('câu hỏi phân tích gửi kèm mức suy nghĩ cao và giới hạn câu trả lời dài hơn; câu hỏi nhanh giữ mức thấp', async () => {
    const bodies: any[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)));
      return sse('Được');
    }));
    for await (const _ of streamGeminiContent(user, undefined, 'gemini-3.8-flash', undefined, { tools: false })) { /* đọc hết */ }
    expect(bodies[0].generationConfig).toMatchObject({ maxOutputTokens: 8192, thinkingConfig: { thinkingLevel: 'high' } });
    bodies.length = 0;
    for await (const _ of streamGeminiContent([msg('2', 'user', 'Xin chào')], undefined, 'gemini-3.8-flash', undefined, { tools: false })) { /* đọc hết */ }
    expect(bodies[0].generationConfig).toMatchObject({ maxOutputTokens: 4096, thinkingConfig: { thinkingLevel: 'low' } });
  });

  it('model treo quá hạn chờ: chuyển model, báo từng lần thử, câu sau hỏi model khác trước; hết hạn phạt thì xếp lại như cũ', async () => {
    vi.useFakeTimers();
    try {
      const calls: string[] = [];
      vi.stubGlobal('fetch', vi.fn((url: string, init: RequestInit) => {
        const model = new URL(url).searchParams.get('model') ?? '';
        calls.push(model);
        if (model === 'gemini-3.8-flash') {
          return new Promise((_, reject) => init.signal!.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
        }
        return Promise.resolve(sse('Được'));
      }));
      const attempts: ModelAttempt[] = [];
      const run = async () => {
        let out = '';
        for await (const c of streamGeminiContent([msg('1', 'user', 'Xin chào')], undefined, 'gemini-3.8-flash', undefined, { tools: false, onAttempt: (a) => attempts.push(a) })) out += c;
        return out;
      };
      const first = run();
      await vi.advanceTimersByTimeAsync(30_000);
      expect(await first).toBe('Được');
      expect(attempts.map((a) => [a.model, a.outcome])).toEqual([['gemini-3.8-flash', 'timeout'], ['gemini-3.6-flash', 'ok']]);
      expect(attempts[0].ms).toBeGreaterThanOrEqual(30_000);

      calls.length = 0;
      expect(await run()).toBe('Được');
      expect(calls).toEqual(['gemini-3.6-flash']);

      vi.setSystemTime(Date.now() + SLOW_MODEL_PENALTY_MS + 1);
      expect(orderCandidateModels(['gemini-3.8-flash', 'gemini-3.6-flash'])[0]).toBe('gemini-3.8-flash');
    } finally {
      vi.useRealTimers();
    }
  });

  it('mất mạng: báo không kết nối được', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    await expect(drain()).rejects.toThrow('Không kết nối được tới Gemini');
  });

  it('proxy từ chối JWT trước khi gọi Gemini: yêu cầu đăng nhập lại ngay', async () => {
    const fetchMock = vi.fn(async () => Response.json({
      code: 'UNAUTHORIZED_INVALID_JWT',
      message: 'Invalid JWT',
    }, { status: 401 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(drain()).rejects.toThrow('Hãy đăng nhập lại');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('Gemini từ chối dữ liệu đầu vào (400): giữ chi tiết và dừng', async () => {
    const fetchMock = vi.fn(async () => Response.json({ error: { message: 'Invalid PDF' } }, { status: 400 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(drain()).rejects.toThrow('Invalid PDF');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('429 ở model chính và 503 ở hai model dự phòng: chỉ gọi lại model trả 503 đầu tiên', async () => {
    vi.useFakeTimers();
    try {
      const fetchMock = vi.fn()
        .mockResolvedValueOnce(new Response(null, { status: 429 }))
        .mockResolvedValueOnce(new Response(null, { status: 503 }))
        .mockResolvedValueOnce(new Response(null, { status: 503 }))
        .mockResolvedValueOnce(sse('PONG'));
      vi.stubGlobal('fetch', fetchMock);
      const result = expect(drain()).resolves.toBe('PONG');
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(3);
      await vi.advanceTimersByTimeAsync(1500);
      await result;
      expect(fetchMock).toHaveBeenCalledTimes(4);
      expect(fetchMock.mock.calls[3][0]).toBe(fetchMock.mock.calls[1][0]);
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([false, true])('luồng đứng sau header được hủy, đã có chữ=%s', async (hasText) => {
    vi.useFakeTimers();
    try {
      const cancel = vi.fn();
      const response = new Response(new ReadableStream({
        start(controller) {
          if (hasText) {
            const event = { candidates: [{ content: { parts: [{ text: 'Đang trả lời' }] } }] };
            controller.enqueue(new TextEncoder().encode('data: ' + JSON.stringify(event) + '\n\n'));
          }
        },
        cancel,
      }));
      const fetchMock = vi.fn().mockResolvedValueOnce(response).mockImplementation(async () => sse('Model dự phòng'));
      vi.stubGlobal('fetch', fetchMock);
      const chunks: string[] = [];
      const pending = (async () => {
        for await (const chunk of streamGeminiContent([msg('1', 'user', 'Xin chào')], undefined, 'gemini-3.8-flash')) {
          chunks.push(chunk);
        }
      })();
      const result = hasText ? expect(pending).rejects.toThrow('quá hạn chờ') : expect(pending).resolves.toBeUndefined();
      await vi.advanceTimersByTimeAsync(30_000);
      await result;
      expect(cancel).toHaveBeenCalledTimes(1);
      expect(chunks).toEqual([hasText ? 'Đang trả lời' : 'Model dự phòng']);
      expect(fetchMock).toHaveBeenCalledTimes(hasText ? 1 : 2);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('thinkingConfigFor', () => {
  it('câu hỏi nhanh giữ mức suy nghĩ thấp như cũ', () => {
    expect(thinkingConfigFor('gemini-2.5-flash')).toEqual({ thinkingBudget: 0 });
    expect(thinkingConfigFor('gemini-3.8-flash')).toEqual({ thinkingLevel: 'low' });
    expect(thinkingConfigFor('gemini-1.5-pro')).toBeUndefined();
  });

  it('câu hỏi cần lập luận được suy nghĩ sâu', () => {
    expect(thinkingConfigFor('gemini-2.5-flash', 'deep')).toEqual({ thinkingBudget: -1 });
    expect(thinkingConfigFor('gemini-3.8-flash', 'deep')).toEqual({ thinkingLevel: 'high' });
    expect(thinkingConfigFor('gemini-1.5-pro', 'deep')).toBeUndefined();
  });
});

describe('chọn mô hình', () => {
  it('mặc định 3.6 Flash; 3.8 Flash (từng treo trọn hạn chờ) xếp cuối danh sách dự phòng', () => {
    resetModelMemory();
    expect(DEFAULT_AI_MODEL).toBe('gemini-3.6-flash');
    expect(orderCandidateModels([DEFAULT_AI_MODEL, ...FALLBACK_AI_MODELS])).toEqual(['gemini-3.6-flash', 'gemini-3.1-flash-lite', 'gemini-3.8-flash']);
    expect(AVAILABLE_AI_MODELS[0].id).toBe(DEFAULT_AI_MODEL);
  });

  it('người dùng tự chọn 3.8 thì vẫn thử 3.8 trước', () => {
    resetModelMemory();
    expect(orderCandidateModels(['gemini-3.8-flash', ...FALLBACK_AI_MODELS])[0]).toBe('gemini-3.8-flash');
  });
});

describe('reasoningDepthFor', () => {
  it.each([
    'Phân tích khả năng trả nợ của công ty này',
    'Có nên cho vay bổ sung vốn lưu động không?',
    'Tính toán nhu cầu vốn lưu động giúp tôi',
    'Đề xuất tài sản bảo đảm thay thế',
    'So sánh hai phương án trả nợ',
  ])('"%s" → sâu', (q) => expect(reasoningDepthFor(q)).toBe('deep'));

  it.each([
    'Xin chào',
    'Có bao nhiêu văn bản?',
    'Danh sách khách hàng mới',
    'Tóm tắt nội dung tài liệu đính kèm.',
    'Lãi suất cho vay ngắn hạn kỳ hạn 6 tháng hiện nay là bao nhiêu, áp dụng cho khách hàng cá nhân vay sản xuất kinh doanh có tài sản bảo đảm?',
  ])('"%s" → nhanh (tra cứu, tóm tắt, kể cả câu dài)', (q) => expect(reasoningDepthFor(q)).toBe('quick'));
});

describe('lời dặn hệ thống', () => {
  it('cho phép dùng hiểu biết chuyên môn và tự suy luận, vẫn giữ ràng buộc không bịa số liệu', () => {
    expect(SYSTEM_INSTRUCTION).toContain('Được tự do dùng hiểu biết chuyên môn rộng');
    expect(SYSTEM_INSTRUCTION).toContain('suy luận từng bước');
    expect(SYSTEM_INSTRUCTION).toContain('không bịa số');
    expect(SYSTEM_INSTRUCTION).toContain('nhắc cán bộ đối chiếu bản hiện hành');
  });

  it('bỏ các lệnh gò câu trả lời vào một phân hệ hoặc một câu cố định', () => {
    expect(SYSTEM_INSTRUCTION).not.toContain('CHỈ TRẢ LỜI VỀ VĂN THƯ');
    expect(SYSTEM_INSTRUCTION).not.toContain('Trả lời đúng một câu');
    expect(SYSTEM_INSTRUCTION).not.toContain('BẮT BUỘC TUÂN THỦ TUYỆT ĐỐI');
    expect(SYSTEM_INSTRUCTION).toContain('Báo cáo huy động');
  });
});

describe('mentionsCustomers', () => {
  it('nhận ra câu hỏi về khách hàng, không nhầm với từ "không", "khi"', () => {
    expect(mentionsCustomers('Danh sách khách hàng')).toBe(true);
    expect(mentionsCustomers('tra cứu CIF 123')).toBe(true);
    expect(mentionsCustomers('KH Nguyễn Văn A còn nợ không')).toBe(true);
    expect(mentionsCustomers('2848-8 nói về gì, khi nào hết hiệu lực không')).toBe(false);
  });
});
