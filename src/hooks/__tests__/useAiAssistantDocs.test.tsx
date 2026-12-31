// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const m = vi.hoisted(() => ({ scan: vi.fn(), stream: vi.fn(), system: vi.fn(), prepare: vi.fn(), lookup: vi.fn(), save: vi.fn() }));

vi.mock('../../lib/ai/geminiClient', () => ({
  DEFAULT_AI_MODEL: 'gemini-test',
  streamGeminiContent: m.stream,
}));
vi.mock('../../lib/ai/systemContext', async (original) => ({
  ...(await original<typeof import('../../lib/ai/systemContext')>()),
  fetchSystemContextData: m.system,
  mentionsCustomers: (q: string) => /khách hàng/i.test(q),
  mentionsReports: (q: string) => /\/reports|trung tâm báo cáo|kết quả kinh doanh|kqkd/i.test(q),
  mentionsAccountData: (q: string) => /tệp khách|khoản vay|kpi|tsđb/i.test(q),
}));
vi.mock('../../lib/ai/docContext', () => ({
  EMPTY_DOC_CONTEXT: { attachments: [], contextText: '', focusIds: [], refs: [], complete: false },
  prepareDocContext: m.prepare,
  lookupSharedAnswer: m.lookup,
}));
vi.mock('../../lib/ai/answerCache', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/ai/answerCache')>()),
  saveCachedAnswer: m.save,
}));

import { useAiAssistant } from '../useAiAssistant';
import { previewResults } from '../../lib/businessResult/previewResults';

const kqkd = vi.hoisted(() => vi.fn());
const deposits = vi.hoisted(() => vi.fn());
vi.mock('../../lib/api/marketSearchApi', () => ({ fetchDeposits: deposits }));
vi.mock('../../lib/api/businessResultApi', () => ({ fetchKqkdSheetAPI: kqkd }));

const PDF = { id: 'docread_1', name: '8.pdf', mimeType: 'application/pdf', size: 1, base64Data: 'QQ==' };
const PREPARED = {
  attachments: [PDF],
  contextText: 'NỘI DUNG VĂN BẢN VĂN THƯ ĐÃ ĐƯỢC ĐÍNH KÈM: ...',
  focusIds: ['8'],
  refs: [{ id: '8', updatedAt: 'v-8' }],
  complete: true,
};

beforeEach(() => {
  localStorage.clear();
  m.stream.mockReset().mockImplementation(async function* () {
    yield 'Trả lời';
  });
  m.system.mockReset().mockResolvedValue({ officialDocs: [] });
  m.prepare.mockReset().mockResolvedValue(PREPARED);
  m.lookup.mockReset().mockResolvedValue({ hit: null, index: null });
  m.save.mockReset().mockResolvedValue(undefined);
});

type Hook = ReturnType<typeof renderHook<ReturnType<typeof useAiAssistant>, unknown>>;
const ask = async (hook: Hook, text: string, atts?: Parameters<ReturnType<typeof useAiAssistant>['sendMessage']>[2]) => {
  await act(async () => {
    await hook.result.current.sendMessage(text, undefined, atts);
  });
};
const setup = (userId: string | null = 'user-a') => renderHook(() => useAiAssistant(userId));

it('xếp lãi suất tiền gửi theo nguồn công khai, không đọc văn bản nội bộ', async () => {
  deposits.mockResolvedValue({ primary: { stamp: '19:00:04 22/12/2026', terms: [6,12], rows: [{ bank: 'A', rates: {6: 4,12: 5} }] }, secondary: null });
  const hook = renderHook(() => useAiAssistant('admin', { studioFormat: 'auto', userRole: 'master_admin', allowedModules: ['tools'] }));
  await ask(hook, 'lập danh sách lãi suất tiền gửi tại có ngân hàng sắp theo thứ tự cao đến thấp');
  expect(deposits).toHaveBeenCalledWith('online');
  expect(hook.result.current.messages.at(-1)?.content).toContain('| 1 | A | 4,00 | 5,00 |');
  expect(m.prepare).not.toHaveBeenCalled();
  expect(m.stream.mock.calls[0][4]).toMatchObject({ tools: false, marketAnalysis: true });
});

it('phân tích một lần từ bảng đã tính, giữ bảng khi mô hình lỗi', async () => {
  const question = 'Phân tích chuyên sâu KQKD của phòng ngày 17/12/2026 về dư nợ và huy động. So sánh với kế hoạch và tháng trước, đánh giá rủi ro, đề xuất 2 hành động ưu tiên. Chỉ dùng số liệu tổng hợp, không nêu khách hàng.';
  const hook = renderHook(() => useAiAssistant('studio', { studioFormat: 'detail', allowedModules: ['tools'], userRole: 'master_admin' }));
  kqkd.mockReset().mockResolvedValue({ version: 1, sheet: previewResults('2026-12-17').sheet });
  await ask(hook, question);
  expect(kqkd).toHaveBeenCalledTimes(1);
  expect(m.stream).toHaveBeenCalledTimes(1);
  expect(m.stream.mock.calls[0][4]).toMatchObject({ tools: false, kqkdAnalysis: true });
  expect(m.stream.mock.calls[0][0][0].content).toContain('8.416,900');
  expect(hook.result.current.messages.at(-1)?.content).toContain('Trả lời');
  m.stream.mockImplementationOnce(() => { throw new Error('Mất kết nối'); });
  await ask(hook, question);
  expect(hook.result.current.error).toBe('Mất kết nối');
  expect(hook.result.current.messages.at(-1)?.content).toContain('8.416,900');
});

it.each(['master_admin', 'user_admin', 'user'] as const)('kiểm tra quyền trước khi đọc KQKD trong Studio cho %s', async userRole => {
  kqkd.mockReset().mockResolvedValue({ version: 1, sheet: previewResults('2026-12-17').sheet });
  const hook = renderHook(() => useAiAssistant('studio-' + userRole, { studioFormat: 'detail', allowedModules: ['credit'], userRole }));
  await ask(hook, 'Báo cáo KQKD dư nợ ngày 17/12/2026');
  expect(m.stream).not.toHaveBeenCalled();
  expect(kqkd).toHaveBeenCalledTimes(userRole === 'user' ? 0 : 1);
  if (userRole === 'user') expect(hook.result.current.error).toContain('quyền');
  else expect(hook.result.current.messages.at(-1)?.content).toContain('8.416,900');
});

describe('useAiAssistant - đọc văn bản Văn thư', () => {
  it('đưa nội dung văn bản liên quan và mô tả vào yêu cầu gửi AI', async () => {
    const hook = setup();
    await ask(hook, '2848-8 nói về gì');

    expect(m.prepare).toHaveBeenCalledWith('2848-8 nói về gì', [], expect.objectContaining({ onStatus: expect.any(Function) }));
    const [history, docContext, model, , extras] = m.stream.mock.calls[0];
    expect(history.at(-1).content).toBe('2848-8 nói về gì');
    expect(docContext).toMatch(/NỘI DUNG VĂN BẢN VĂN THƯ ĐÃ ĐƯỢC ĐÍNH KÈM/);
    expect(model).toBe('gemini-test');
    expect(extras.attachments).toEqual([PDF]);
  });

  it('tệp văn bản chỉ gửi cho lượt này, không nằm trong lịch sử chat đã lưu', async () => {
    const hook = setup();
    await ask(hook, '2848-8 nói về gì');
    expect(JSON.stringify(Object.entries(localStorage))).not.toContain('QQ==');
    expect(hook.result.current.messages.every((x) => !x.attachments)).toBe(true);
    expect(hook.result.current.messages.map((x) => x.role)).toEqual(['user', 'assistant']);
  });

  it('nhớ văn bản đang bàn để câu nối tiếp không phải nêu lại số hiệu', async () => {
    const hook = setup();
    await ask(hook, '2848-8 nói về gì');
    await ask(hook, 'Bảng lãi suất chi tiết');
    expect(m.prepare.mock.calls[0][1]).toEqual([]);
    expect(m.prepare.mock.calls[1][1]).toEqual(['8']);
  });

  it('đổi sang phiên chat khác thì quên văn bản đang bàn', async () => {
    const hook = setup();
    await ask(hook, '2848-8 nói về gì');
    act(() => hook.result.current.selectThread('th_khac'));
    await ask(hook, 'Bảng lãi suất chi tiết');
    expect(m.prepare.mock.calls[1][1]).toEqual([]);
  });

  it('chỉ tải danh sách khách hàng khi câu hỏi nhắc tới khách hàng', async () => {
    const hook = setup();
    await ask(hook, '2848-8 nói về gì');
    await ask(hook, 'Danh sách khách hàng');
    expect(m.system.mock.calls[0][0]).toMatchObject({ includeCustomers: false, includeFinancials: false });
    expect(m.system.mock.calls[1][0]).toMatchObject({ includeCustomers: true, includeFinancials: false });
  });

  it.each(['313,750,000 lãi suất 14.7% gốc lãi hàng tháng sẽ là bao nhiêu', 'Hướng dẫn viết Python', 'Xin chào', 'Lãi suất bình quân danh mục của tôi', 'Lãi suất kép là gì?', 'Giải thích lệnh ls trên Linux'])('bỏ qua Văn thư khi hỏi %s', async (q) => {
    const hook = setup();
    await ask(hook, q);
    expect(m.lookup).not.toHaveBeenCalled();
    expect(m.prepare).not.toHaveBeenCalled();
    expect(m.system).toHaveBeenCalledWith(expect.objectContaining({ includeDocs: false }));
    expect(m.stream).toHaveBeenCalled();
  });

  it('giữ câu nối tiếp nhưng bỏ văn bản khi chuyển sang tính gốc lãi', async () => {
    const hook = setup();
    await ask(hook, 'Theo thông báo 2848-8 lãi suất 14% áp dụng khi nào?');
    await ask(hook, 'Đối tượng áp dụng là ai?');
    await ask(hook, 'Vay 300 triệu lãi suất 9% mỗi tháng trả bao nhiêu?');
    expect(m.prepare).toHaveBeenCalledTimes(2);
    expect(m.system.mock.calls[2][0].includeDocs).toBe(false);
  });

  it('chỉ tải danh mục Văn thư khi câu hỏi liên quan văn bản', async () => {
    const hook = setup();
    await ask(hook, 'Nhóm nợ 2 là gì');
    expect(m.system.mock.calls[0][0]).toMatchObject({ includeDocs: false });
    const other = setup();
    await ask(other, '2848-8 nói về gì');
    expect(m.system.mock.calls[1][0]).toMatchObject({ includeDocs: true });
  });

  it('chỉ nạp báo cáo tài chính khi câu hỏi nhắc tới tài chính doanh nghiệp', async () => {
    const hook = setup();
    await ask(hook, '2848-8 nói về gì');
    await ask(hook, 'Phân tích báo cáo tài chính và khả năng trả nợ');
    expect(m.system.mock.calls[0][0]).toMatchObject({ includeFinancials: false });
    expect(m.system.mock.calls[1][0]).toMatchObject({ includeFinancials: true });
  });

  it('không có văn bản liên quan thì không gửi tệp nào', async () => {
    m.prepare.mockResolvedValue({ attachments: [], contextText: '', focusIds: [], refs: [], complete: false });
    const hook = setup();
    await ask(hook, 'LTV tối đa là bao nhiêu');
    expect(m.stream.mock.calls[0][4].attachments).toEqual([]);
    expect(m.stream.mock.calls[0][1]).toBeUndefined();
  });

  it('tra cứu văn bản lỗi bất ngờ thì AI vẫn trả lời, không treo', async () => {
    m.prepare.mockRejectedValue(new Error('mạng lỗi'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const hook = setup();
    await ask(hook, '2848-8 nói về gì');
    expect(hook.result.current.isStreaming).toBe(false);
    expect(hook.result.current.messages.at(-1)?.content).toBe('Trả lời');
    warn.mockRestore();
  });

  it('báo tiến trình rồi xóa khi xong', async () => {
    const hook = setup();
    expect(hook.result.current.statusText).toBe('');
    await ask(hook, '2848-8');
    expect(hook.result.current.statusText).toBe('');
  });
});

describe('useAiAssistant - chat riêng theo tài khoản', () => {
  it('đổi tài khoản trên cùng trình duyệt thì không thấy chat của người trước, quay lại thì còn nguyên', async () => {
    const hook = renderHook(({ uid }) => useAiAssistant(uid), { initialProps: { uid: 'user-a' as string | null } });
    await act(async () => {
      await hook.result.current.sendMessage('Câu hỏi của A');
    });
    expect(hook.result.current.threads).toHaveLength(1);
    expect(hook.result.current.messages).toHaveLength(2);

    hook.rerender({ uid: 'user-b' });
    expect(hook.result.current.threads).toEqual([]);
    expect(hook.result.current.messages).toEqual([]);
    expect(hook.result.current.activeThreadId).toBeNull();

    await act(async () => {
      await hook.result.current.sendMessage('Câu hỏi của B');
    });
    expect(hook.result.current.messages[0].content).toBe('Câu hỏi của B');

    hook.rerender({ uid: 'user-a' });
    expect(hook.result.current.messages[0].content).toBe('Câu hỏi của A');
    expect(hook.result.current.threads).toHaveLength(1);
  });

  it('khóa lưu có mã tài khoản, không còn khóa chung cũ', async () => {
    const hook = setup('user-a');
    await ask(hook, 'xin chào');
    const keys = Object.keys(localStorage);
    expect(keys.some((k) => k.startsWith('cm_ai_threads_v2:user-a'))).toBe(true);
    expect(keys.some((k) => k.startsWith('cm_ai_messages_v2:user-a:'))).toBe(true);
    expect(keys.some((k) => k === 'cm_ai_threads_v1' || k.startsWith('cm_ai_messages_v1_'))).toBe(false);
  });

  it('chat cũ không gắn tài khoản (bản trước) không hiện ra cho ai', () => {
    localStorage.setItem('cm_ai_threads_v1', JSON.stringify([{ id: 'cu', title: 'Chat của ai đó', createdAt: '', updatedAt: '' }]));
    expect(setup('user-a').result.current.threads).toEqual([]);
  });

  it('chưa đăng nhập thì chat chỉ ở trong bộ nhớ, không ghi gì vào máy', async () => {
    const hook = setup(null);
    await ask(hook, 'xin chào');
    expect(hook.result.current.messages).toHaveLength(2);
    expect(localStorage.length).toBe(0);
  });
});

describe('useAiAssistant - bộ nhớ trả lời dùng chung', () => {
  const Q = 'lãi suất cho vay ngắn hạn';
  const HIT = { question: Q, answer: 'Đáp án người khác đã hỏi', docRefs: [{ id: '8', updatedAt: 'v-8' }], updatedAt: '2026-10-06T00:00:00Z' };

  it('câu hỏi người khác đã hỏi: trả lời ngay, không đọc lại văn bản, không gọi AI', async () => {
    m.lookup.mockResolvedValue({ hit: HIT, index: [] });
    const hook = setup();
    await ask(hook, Q);

    expect(m.prepare).not.toHaveBeenCalled();
    expect(m.system).not.toHaveBeenCalled();
    expect(m.stream).not.toHaveBeenCalled();
    expect(m.save).not.toHaveBeenCalled();
    const last = hook.result.current.messages.at(-1);
    expect(last).toMatchObject({ role: 'assistant', content: 'Đáp án người khác đã hỏi', fromCache: true });
    expect(hook.result.current.isStreaming).toBe(false);
    expect(hook.result.current.statusText).toBe('');
  });

  it('chưa có trong bộ nhớ: hỏi AI rồi lưu câu trả lời kèm văn bản căn cứ cho người sau', async () => {
    const hook = setup();
    await ask(hook, Q);

    expect(m.lookup).toHaveBeenCalledWith(Q);
    expect(m.save).toHaveBeenCalledWith({
      key: 'cho han lai ngan suat vay',
      question: Q,
      answer: 'Trả lời',
      docRefs: [{ id: '8', updatedAt: 'v-8' }],
      model: 'gemini-test',
    });
    expect(hook.result.current.messages.at(-1)?.fromCache).toBeUndefined();
  });

  it('danh mục đã tải ở bước tra bộ nhớ được dùng lại, không tải lần nữa', async () => {
    const index = [{ id: '8' }];
    m.lookup.mockResolvedValue({ hit: null, index });
    await ask(setup(), Q);
    expect(m.prepare.mock.calls[0][2].index).toBe(index);
  });

  it.each([
    ['câu nối tiếp (không phải câu đầu của cuộc chat)', async (h: Hook) => { await ask(h, 'mở đầu'); m.lookup.mockClear(); m.save.mockClear(); await ask(h, Q); }],
    ['hỏi về khách hàng', async (h: Hook) => ask(h, 'lãi suất của khách hàng A')],
    ['kèm tệp người dùng tự gửi', async (h: Hook) => ask(h, Q, [{ id: 'x', name: 'x.pdf', mimeType: 'application/pdf', size: 1, base64Data: 'QQ==' }])],
  ])('%s: không tra và không lưu bộ nhớ dùng chung', async (_name, run) => {
    const hook = setup();
    await run(hook);
    expect(m.lookup).not.toHaveBeenCalled();
    expect(m.save).not.toHaveBeenCalled();
  });

  it('AI không gọi được: báo lỗi thật, không tạo tin trả lời rỗng; Thử lại gửi lại đúng câu hỏi và có câu trả lời', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    // eslint-disable-next-line require-yield
    m.stream.mockImplementationOnce(async function* () {
      throw new Error('Đã hết hạn mức gọi Gemini (HTTP 429). Thử lại sau ít phút.');
    });
    const hook = setup();
    await ask(hook, 'Phân tích báo cáo tài chính trong tệp đính kèm');
    expect(hook.result.current.error).toContain('HTTP 429');
    expect(hook.result.current.messages.map((x) => x.role)).toEqual(['user']);

    await act(async () => {
      await hook.result.current.retryLast();
    });
    expect(hook.result.current.error).toBeNull();
    expect(hook.result.current.messages.map((x) => [x.role, x.content])).toEqual([
      ['user', 'Phân tích báo cáo tài chính trong tệp đính kèm'],
      ['assistant', 'Trả lời'],
    ]);

    act(() => hook.result.current.dismissError());
    await act(async () => {
      await hook.result.current.retryLast();
    });
    expect(hook.result.current.messages).toHaveLength(2);
  });

  it('không lưu khi AI dùng câu trả lời dự phòng (không đọc được văn bản thật)', async () => {
    m.stream.mockImplementation(async function* (_h: unknown, _d: unknown, _m: unknown, _s: unknown, extras: { onFallback: () => void }) {
      extras.onFallback();
      yield 'Câu dự phòng';
    });
    await ask(setup(), Q);
    expect(m.save).not.toHaveBeenCalled();
  });

  it('không lưu khi AI đã tra công cụ tri thức, dù câu hỏi khớp văn bản', async () => {
    m.stream.mockImplementation(async function* (_h: unknown, _d: unknown, _m: unknown, _s: unknown, extras: { onToolUse?: () => void }) {
      extras.onToolUse?.();
      yield 'Trả lời theo tri thức';
    });
    await ask(setup(), Q);
    expect(m.save).not.toHaveBeenCalled();
  });

  it('không lưu khi chưa đọc đủ văn bản, khi AI lỗi giữa chừng, hoặc không có văn bản căn cứ', async () => {
    m.prepare.mockResolvedValue({ ...PREPARED, complete: false });
    await ask(setup(), Q);
    expect(m.save).not.toHaveBeenCalled();

    m.prepare.mockResolvedValue(PREPARED);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    m.stream.mockImplementation(async function* () {
      yield 'dở';
      throw new Error('đứt kết nối');
    });
    await ask(setup(), Q);
    expect(m.save).not.toHaveBeenCalled();

    m.stream.mockImplementation(async function* () {
      yield 'ok';
    });
    m.prepare.mockResolvedValue({ attachments: [], contextText: '', focusIds: [], refs: [], complete: false });
    await ask(setup(), 'tra cứu lãi suất bất kỳ khác');
    expect(m.save).not.toHaveBeenCalled();
  });

  it('lưu bộ nhớ lỗi (vd chưa áp migration) không làm hỏng câu trả lời đang hiển thị', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    m.save.mockRejectedValue(new Error('relation does not exist'));
    const hook = setup();
    await ask(hook, Q);
    await act(async () => {});
    expect(hook.result.current.messages.at(-1)?.content).toBe('Trả lời');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('Hỏi lại AI: bỏ bộ nhớ, đọc lại văn bản và làm mới câu trả lời', async () => {
    m.lookup.mockResolvedValue({ hit: HIT, index: [] });
    const hook = setup();
    await ask(hook, Q);
    const cachedMsg = hook.result.current.messages.at(-1)!;
    m.lookup.mockClear();

    await act(async () => {
      await hook.result.current.refreshAnswer(cachedMsg.id);
    });

    expect(m.lookup).not.toHaveBeenCalled();
    expect(m.stream).toHaveBeenCalledTimes(1);
    expect(hook.result.current.messages.map((x) => x.role)).toEqual(['user', 'assistant']);
    expect(hook.result.current.messages.at(-1)).toMatchObject({ content: 'Trả lời' });
    expect(hook.result.current.messages.at(-1)?.fromCache).toBeUndefined();
    expect(m.save).toHaveBeenCalledWith(expect.objectContaining({ question: Q, answer: 'Trả lời' }));
  });
});

describe('useAiAssistant - Trung tâm báo cáo (/reports) và tệp khách hàng', () => {
  it('câu hỏi /reports hoặc kết quả kinh doanh đơn vị không dùng cache chung, không tự nạp nhầm BCTC DN và truyền currentPath + allowedModules', async () => {
    const hook = renderHook(() => useAiAssistant('user-a', { currentPath: '/tools/reports', allowedModules: ['credit'], userRole: 'user' }));
    await ask(hook, 'đọc /reports và kết quả kinh doanh');

    expect(m.lookup).not.toHaveBeenCalled();
    expect(m.save).not.toHaveBeenCalled();
    expect(m.system).toHaveBeenCalledWith(expect.objectContaining({ includeFinancials: false }));
    const extras = m.stream.mock.calls[0][4];
    expect(extras).toMatchObject({ currentPath: '/tools/reports', allowedModules: ['credit'], userId: 'user-a', userRole: 'user' });
  });

  it('câu hỏi về tệp khách hàng hoặc KPI không tra/lưu cache dùng chung', async () => {
    const hook = renderHook(() => useAiAssistant('user-a', { currentPath: '/customers', allowedModules: ['credit'], userRole: 'user' }));
    await ask(hook, 'xem tệp khách hàng hiện tại');

    expect(m.lookup).not.toHaveBeenCalled();
    expect(m.save).not.toHaveBeenCalled();
  });
});

it('ghi kết quả lưu báo cáo vào cuộc trò chuyện mà không gửi số liệu tới mô hình', async () => {
  const hook = setup();
  const reportReply = 'KQKD đã cập nhật. Khoản vay chưa lưu.';
  await act(async () => {
    await hook.result.current.sendMessage('bang.csv', null, undefined, { reportReply });
  });
  expect(hook.result.current.messages.at(-1)).toMatchObject({ role: 'assistant', content: reportReply });
  expect(hook.result.current.isStreaming).toBe(false);
  expect(m.stream).not.toHaveBeenCalled();
  hook.unmount();
});

const selected = { id: 'selected', fileName: 'TS_KQDG 2026.pdf', title: 'TS_KQDG 2026.pdf', fileUrl: 'blob:test',
  fileType: 'application/pdf', fileSize: 3, storageProvider: 'local' } as import('../../types/dispatch').DispatchDocument;

it('cập nhật từ tệp Kho mở bản nháp định giá, không tìm văn thư khác', async () => {
  const onCreditFiles = vi.fn();
  const hook = renderHook(() => useAiAssistant('user-a', { onCreditFiles }));
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, blob: async () => new Blob(['abc']) })));
  try {
    await act(async () => hook.result.current.sendMessage('cập nhật', selected));
    expect(onCreditFiles).toHaveBeenCalledWith([expect.objectContaining({ name: selected.fileName, base64Data: 'YWJj' })]);
    expect(m.prepare).not.toHaveBeenCalled();
    expect(m.stream).not.toHaveBeenCalled();
    await act(async () => hook.result.current.sendMessage('tóm tắt', selected));
    expect(m.stream.mock.calls[0][4].attachments[0].base64Data).toBe('YWJj');
    expect(m.prepare).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

it('lỗi đọc tệp Kho thì báo lỗi và dừng', async () => {
  const hook = setup();
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 403 })));
  try {
    await act(async () => hook.result.current.sendMessage('cập nhật', selected));
    expect(hook.result.current.error).toContain('403');
    expect(m.stream).not.toHaveBeenCalled();
    expect(m.prepare).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

vi.mock('../../lib/ai/scanArchive', () => ({ scanArchive: m.scan }));

it.each([true, false])('tìm và chuyển hồ sơ từ kho sang thẻ duyệt theo quyền %s', async allowed => {
  const propose = vi.fn();
  m.scan.mockReset().mockResolvedValue({ drafts: [PDF], summary: 'Đã nhận tệp' });
  const hook = renderHook(() => useAiAssistant('user-a', { allowedModules: allowed ? ['credit', 'storage'] : ['credit'],
    userRole: 'user', onCreditFiles: propose }));
  await act(async () => { await hook.result.current.sendMessage('Vào kho tìm hồ sơ của Danh Thị Yến Phượng'); });
  expect(m.scan).toHaveBeenCalledTimes(allowed ? 1 : 0);
  expect(propose).toHaveBeenCalledTimes(allowed ? 1 : 0);
  if (allowed) expect(propose).toHaveBeenCalledWith([PDF]);
});
