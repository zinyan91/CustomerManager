import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import type { AiChatMessage } from '../../../types/ai';
import type { ChuDe } from '../triThuc/phanTichTriThuc';

const m = vi.hoisted(() => ({ kho: vi.fn(), getSession: vi.fn() }));
vi.mock('../triThuc/khoTriThuc', () => ({ taiKhoTriThuc: m.kho }));
vi.mock('../../supabase', () => ({
  supabase: { auth: { getSession: m.getSession } },
}));

import { AiUnavailableError, resetModelMemory, streamGeminiContent, HEADER_TIMEOUT_MS, HEADER_TIMEOUT_WITH_FILES_MS, type StreamExtras } from '../geminiClient';
import * as businessApi from '../../api/businessResultApi';

const CHU_DE: ChuDe = {
  id: 'lai-lich-tra-no', tieuDe: 'Lãi và lịch trả nợ', moTa: 'm', nhom: 'Tính toán và lãi',
  tuKhoa: ['lãi'], trang: ['/loans'], nguon: [], noiDung: 'NOI-DUNG-THU',
};
const hoi: AiChatMessage[] = [{ id: '1', role: 'user', content: 'tính lãi thế nào', createdAt: '' }];
const khoiSse = (...suKien: unknown[]) =>
  new Response(new ReadableStream({
    start(c) {
      for (const e of suKien) c.enqueue(new TextEncoder().encode('data: ' + JSON.stringify(e) + '\n\n'));
      c.close();
    },
  }));
const parts = (p: unknown[]) => ({ candidates: [{ content: { parts: p } }] });
const bodyCuaLanGoi = (f: ReturnType<typeof vi.fn>, i: number) => JSON.parse((f.mock.calls[i][1] as RequestInit).body as string);
const gom = async (extras: StreamExtras = {}) => {
  let s = '';
  for await (const c of streamGeminiContent(hoi, undefined, 'gemini-3.8-flash', undefined, extras)) s += c;
  return s;
};

beforeEach(() => {
  resetModelMemory();
  m.kho.mockReset().mockResolvedValue([CHU_DE]);
  m.getSession.mockReset().mockResolvedValue({ data: { session: { access_token: 'jwt-tools' } }, error: null });
  vi.stubEnv('VITE_SUPABASE_URL', 'https://proj.supabase.co');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('streamGeminiContent với công cụ tri thức', () => {
  it('trong Reports có thể yêu cầu biểu lãi suất và nhận tệp trong chat', async () => {
    const call = { name:'xuatTepFelix', args:{ nguon:'bang-phan-tich', dinhDang:'xlsx', cot:['Kỳ','Giá trị'], dong:[['T11','12']] } };
    const f = vi.fn().mockResolvedValueOnce(khoiSse(parts([{ functionCall:call }])))
      .mockResolvedValueOnce(khoiSse(parts([{ text:'Đã tạo.' }])));
    vi.stubGlobal('fetch', f);
    const deliver = vi.fn(() => true);
    await gom({ currentPath:'/hub/reports',allowedModules:['rates','credit'],userRole:'user_admin',userId:'u',
      exportBridge:{ deliver, current:()=>0 } });
    const tools = bodyCuaLanGoi(f,0).tools[0].functionDeclarations;
    const outputs = tools.find((item: {name:string}) => item.name === 'xuatTepFelix');
    expect(outputs.parameters.properties.nguon.enum).toEqual(expect.arrayContaining(['vay-ngan-han','vay-trung-dai-han','huy-dong','cof','kqkd']));
    expect(deliver).toHaveBeenCalledWith(expect.objectContaining({ filename:expect.stringMatching(/\.xlsx$/) }));
    expect(bodyCuaLanGoi(f,1).contents[2].parts[0].functionResponse.response.ketQua).not.toHaveProperty('blob');
  });
  it('đọc GAP và biến động từ cuộc trò chuyện mới ở màn khách hàng', async () => {
    vi.spyOn(businessApi, 'fetchKqkdSheetAPI').mockResolvedValue({
      version: 1, updatedAt: null, sheet: {
        title: '', subtitle: '', unitNote: 'triệu đồng',
        columns: [
          { kind: 'value', id: 'a', label: '30/11/2026' },
          { kind: 'value', id: 'b', label: '16/12/2026' },
          { kind: 'value', id: 'p', label: 'KH 2026' },
          { kind: 'gap', id: 'g', label: 'GAP', plan: 'p' },
        ],
        rows: [{ id: 'dn', label: 'Dư nợ', unit: 'triệu', sub: false, cumulative: false, values: { a: 100, b: 91, p: 130 } }],
      },
    });
    const call = { name: 'phanTichBaoCao', args: { baoCao: 'kqkd', tuKhoa: 'dư nợ', cacKy: ['2026-11','2026-12-16'] } };
    const f = vi.fn().mockResolvedValueOnce(khoiSse(parts([{ functionCall: call }])))
      .mockResolvedValueOnce(khoiSse(parts([{ text: 'Đã tra.' }])));
    vi.stubGlobal('fetch', f);
    const question = [{ ...hoi[0], content: 'Dư nợ 16/12 so với tháng 11 vừa rồi giảm bao nhiêu, còn cách GAP bao nhiêu?' }];
    const stream = streamGeminiContent(question, undefined, 'gemini-3.8-flash', undefined, {
      currentPath: '/customers', allowedModules: ['credit'], userId: 'u-1', userRole: 'user_admin',
    });
    expect((await stream.next()).value).toBe('Đã tra.');
    const result = bodyCuaLanGoi(f, 1).contents[2].parts[0].functionResponse.response.ketQua.kqkd;
    expect(result.dienBien[1].chiTieu[0].chenhLech).toBe(-9);
    expect(result.gapTheoKy[1].keHoachTruThucHien).toBe(39);
  });
  it('gửi tools và bản đồ chủ đề; model gọi công cụ thì gọi lại với parts nguyên vẹn và kết quả tra', async () => {
    const goiParts = [{ text: 'Để tôi tra. ' }, { functionCall: { name: 'traCuuHeThong', args: { chuDe: 'lãi' } }, thoughtSignature: 'SIG-XYZ' }];
    const f = vi.fn()
      .mockImplementationOnce(async () => khoiSse(parts(goiParts)))
      .mockImplementationOnce(async () => khoiSse(parts([{ text: 'Gốc chia đều.' }])));
    vi.stubGlobal('fetch', f);
    const onToolUse = vi.fn();

    expect(await gom({ onToolUse })).toBe('Để tôi tra. Gốc chia đều.');

    expect(f).toHaveBeenCalledTimes(2);
    const b1 = bodyCuaLanGoi(f, 0);
    expect(b1.tools[0].functionDeclarations[0].name).toBe('traCuuHeThong');
    expect(b1.system_instruction.parts[0].text).toContain('lai-lich-tra-no (Lãi và lịch trả nợ)');

    const b2 = bodyCuaLanGoi(f, 1);
    expect(b2.contents).toHaveLength(3);
    expect(b2.contents[1]).toEqual({ role: 'model', parts: goiParts });
    expect(b2.contents[2].parts[0].functionResponse.name).toBe('traCuuHeThong');
    expect(JSON.stringify(b2.contents[2])).toContain('NOI-DUNG-THU');
    expect(f.mock.calls[1][0]).toBe(f.mock.calls[0][0]);
    expect(onToolUse).toHaveBeenCalledTimes(1);
  });

  it('một khối SSE chứa nhiều parts: đọc hết chữ trong mọi part', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => khoiSse(parts([{ text: 'Một ' }, { text: 'hai' }]))));
    expect(await gom()).toBe('Một hai');
  });

  it('tools: false thì không gửi tools và không nạp kho', async () => {
    const f = vi.fn(async () => khoiSse(parts([{ text: 'ok' }])));
    vi.stubGlobal('fetch', f);
    expect(await gom({ tools: false })).toBe('ok');
    expect(bodyCuaLanGoi(f, 0).tools).toBeUndefined();
    expect(m.kho).not.toHaveBeenCalled();
  });

  it('kho tri thức nạp lỗi: vẫn trả lời bình thường, không có tools', async () => {
    m.kho.mockRejectedValue(new Error('a.md: thiếu trường id'));
    const canhBao = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const f = vi.fn(async () => khoiSse(parts([{ text: 'vẫn trả lời' }])));
    vi.stubGlobal('fetch', f);
    expect(await gom()).toBe('vẫn trả lời');
    expect(bodyCuaLanGoi(f, 0).tools).toBeUndefined();
    expect(canhBao).toHaveBeenCalled();
  });

  it('kho rỗng thì không gửi tools', async () => {
    m.kho.mockResolvedValue([]);
    const f = vi.fn(async () => khoiSse(parts([{ text: 'ok' }])));
    vi.stubGlobal('fetch', f);
    await gom();
    expect(bodyCuaLanGoi(f, 0).tools).toBeUndefined();
  });

  it('lượt sau cũng chờ lâu như lượt đầu khi có tệp đính kèm (90 giây, không phải 30 giây)', async () => {
    const f = vi.fn()
      .mockImplementationOnce(async () => khoiSse(parts([{ functionCall: { name: 'traCuuHeThong', args: {} } }])))
      .mockImplementationOnce(async () => khoiSse(parts([{ text: 'ok' }])));
    vi.stubGlobal('fetch', f);
    const doTre = vi.spyOn(globalThis, 'setTimeout');
    const tep = [{ id: 'a', name: 'a.pdf', mimeType: 'application/pdf', size: 1, base64Data: 'QQ==' }];

    expect(await gom({ attachments: tep })).toBe('ok');

    const cho = doTre.mock.calls.map((c) => c[1]).filter((d) => d === HEADER_TIMEOUT_MS || d === HEADER_TIMEOUT_WITH_FILES_MS);
    expect(cho.length).toBeGreaterThanOrEqual(2);
    expect(new Set(cho)).toEqual(new Set([HEADER_TIMEOUT_WITH_FILES_MS]));
  });

  it('tin nhắn có tệp đính kèm người dùng tự gửi (messages[].attachments) cũng được hưởng hạn chờ lâu', async () => {
    const f = vi.fn().mockImplementationOnce(async () => khoiSse(parts([{ text: 'ok' }])));
    vi.stubGlobal('fetch', f);
    const doTre = vi.spyOn(globalThis, 'setTimeout');
    const tinKemTep: AiChatMessage[] = [
      {
        id: '1',
        role: 'user',
        content: 'đọc báo cáo tài chính này',
        createdAt: '',
        attachments: [{ id: 'a', name: 'bctc.xlsx', mimeType: 'text/plain', size: 100, textData: 'du lieu', base64Data: '' }],
      },
    ];

    let kq = '';
    for await (const chunk of streamGeminiContent(tinKemTep)) kq += chunk;
    expect(kq).toBe('ok');

    const cho = doTre.mock.calls.map((c) => c[1]).filter((d) => d === HEADER_TIMEOUT_MS || d === HEADER_TIMEOUT_WITH_FILES_MS);
    expect(new Set(cho)).toEqual(new Set([HEADER_TIMEOUT_WITH_FILES_MS]));
  });

  it('AI không phát ra chữ nào: báo lỗi nêu rõ, không im lặng', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => khoiSse(parts([]))));
    const loi = await gom().catch((e: unknown) => e);
    expect(loi).toBeInstanceOf(AiUnavailableError);
    expect((loi as Error).message).toContain('không đưa ra câu trả lời');
  });

  it('gọi công cụ rồi lượt sau không có chữ: cũng báo lỗi', async () => {
    const f = vi.fn()
      .mockImplementationOnce(async () => khoiSse(parts([{ functionCall: { name: 'traCuuHeThong', args: {} } }])))
      .mockImplementationOnce(async () => khoiSse(parts([])));
    vi.stubGlobal('fetch', f);
    await expect(gom()).rejects.toThrow('không đưa ra câu trả lời');
  });

  it.each([true, false])('gửi lại kết quả tra cứu một lần khi Gemini trả 503, phục hồi=%s', async (recovered) => {
    vi.useFakeTimers();
    try {
      const f = vi.fn()
        .mockImplementationOnce(async () => khoiSse(parts([{ functionCall: { name: 'traCuuHeThong', args: {} }, thoughtSignature: 'SIG' }])))
        .mockResolvedValueOnce(new Response('{}', { status: 503 }))
        .mockResolvedValueOnce(recovered ? khoiSse(parts([{ text: 'Đã tra cứu.' }])) : new Response('{}', { status: 503 }));
      vi.stubGlobal('fetch', f);
      const onToolUse = vi.fn();
      const pending = gom({ onToolUse });
      const result = recovered
        ? expect(pending).resolves.toBe('Đã tra cứu.')
        : expect(pending).rejects.toThrow('HTTP 503');
      await vi.advanceTimersByTimeAsync(1000);
      await result;
      expect(f).toHaveBeenCalledTimes(3);
      expect(f.mock.calls[2][0]).toBe(f.mock.calls[1][0]);
      expect(bodyCuaLanGoi(f, 2)).toEqual(bodyCuaLanGoi(f, 1));
      expect(onToolUse).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('không cấp công cụ báo cáo và KPI cho chuyên viên có quyền tín dụng', async () => {
    m.kho.mockResolvedValue([CHU_DE]);
    const f = vi.fn(async () => khoiSse(parts([{ text: 'ok' }])));
    vi.stubGlobal('fetch', f);
    await gom({ currentPath: '/dashboard', allowedModules: ['credit', 'tools'], userId: 'u-1', userRole: 'user' });
    const names = bodyCuaLanGoi(f, 0).tools[0].functionDeclarations.map((d: { name: string }) => d.name);
    expect(names).not.toContain('docTrungTamBaoCao');
    expect(names).not.toContain('phanTichBaoCao');
    expect(names).not.toContain('docTeamKpiVaTienDo');
    expect(names).not.toContain('docKpiNhanSu');
  });

  it('ở trang /tools/reports với quyền credit: SRBO chỉ đọc hồ sơ tín dụng, không cấp công cụ đề xuất ghi và liệt kê đủ tab Báo cáo huy động', async () => {
    m.kho.mockResolvedValue([CHU_DE]);
    const f = vi.fn(async () => khoiSse(parts([{ text: 'ok' }])));
    vi.stubGlobal('fetch', f);

    const kq = await gom({
      currentPath: '/tools/reports',
      allowedModules: ['credit'],
      userId: 'u-1',
      userRole: 'user_admin',
      onProposeAction: () => {},
      exportBridge: { deliver: () => true, current: () => 0 },
    });
    expect(kq).toBe('ok');

    const body = bodyCuaLanGoi(f, 0);
    const names = body.tools[0].functionDeclarations.map((d: { name: string }) => d.name);
    expect(names).toEqual([
      'xuatTepFelix',
      'traCuuHeThong',
      'docTrungTamBaoCao',
      'phanTichBaoCao',
      'traCuuKhachHang',
      'docTeamKpiVaTienDo',
      'docKpiNhanSu',
      'docKiemSoatSauVay',
      'quanLyBoNho',
    ]);
    const exportTool = body.tools[0].functionDeclarations.find((d: { name: string }) => d.name === 'xuatTepFelix');
    expect(exportTool.parameters.properties.nguon.enum).toContain('tien-do');
    expect(body.system_instruction.parts[0].text).toContain('TRANG NGƯỜI DÙNG ĐANG MỞ: /tools/reports');
    expect(body.system_instruction.parts[0].text).toContain('Báo cáo huy động');
  });

  it('Admin và RBO có quyền credit vẫn được cấp công cụ đề xuất ghi; SRBO có thêm quyền kho vẫn bị chặn ghi khách hàng/tiến độ', async () => {
    m.kho.mockResolvedValue([CHU_DE]);
    const f = vi.fn(async () => khoiSse(parts([{ text: 'ok' }])));
    vi.stubGlobal('fetch', f);

    await gom({ currentPath: '/tools/reports', allowedModules: ['credit'], userId: 'u-1', userRole: 'master_admin', onProposeAction: () => {} });
    expect(bodyCuaLanGoi(f, 0).tools[0].functionDeclarations.map((d: { name: string }) => d.name)).toContain('deXuatCapNhatDuLieu');

    await gom({ currentPath: '/customers', allowedModules: ['credit'], userId: 'u-2', userRole: 'user', onProposeAction: () => {} });
    expect(bodyCuaLanGoi(f, 1).tools[0].functionDeclarations.map((d: { name: string }) => d.name)).toContain('deXuatCapNhatDuLieu');

    const propose = vi.fn();
    const srboFetch = vi.fn()
      .mockResolvedValueOnce(khoiSse(parts([{ functionCall: { name: 'deXuatCapNhatDuLieu', args: { loaiDuLieu: 'khach-hang', hoTen: 'A' } } }])))
      .mockResolvedValueOnce(khoiSse(parts([{ text: 'Không có quyền.' }])));
    vi.stubGlobal('fetch', srboFetch);
    await gom({ currentPath: '/tools/reports', allowedModules: ['credit', 'inventory'], userId: 'u-3', userRole: 'user_admin', onProposeAction: propose });
    expect(propose).not.toHaveBeenCalled();
    expect(JSON.stringify(bodyCuaLanGoi(srboFetch, 1).contents[2])).toContain('khongTheTaoDeXuat');
  });

  it('hỏi /reports nhưng thiếu quyền module credit/tools: không cấp công cụ tín dụng/báo cáo, vẫn cấp tra cứu chung & văn thư', async () => {
    m.kho.mockResolvedValue([CHU_DE]);
    const f = vi.fn(async () => khoiSse(parts([{ text: 'ok' }])));
    vi.stubGlobal('fetch', f);

    let out = '';
    for await (const c of streamGeminiContent(
      [{ id: '1', role: 'user', content: 'đọc /reports giúp tôi', createdAt: '' }],
      undefined,
      'gemini-3.8-flash',
      undefined,
      { allowedModules: ['dispatch'] },
    )) out += c;

    expect(out).toBe('ok');
    const body = bodyCuaLanGoi(f, 0);
    const names = body.tools[0].functionDeclarations.map((d: { name: string }) => d.name);
    expect(names).toEqual(['traCuuHeThong', 'traCuuVanThu']);
  });

  it('M10: chỉ khai báo traCuuLaiSuatVaCof và traCuuQuyDinhNghiepVu khi có quyền module và không bị tắt trong disabledFeatures', async () => {
    m.kho.mockResolvedValue([CHU_DE]);
    const f = vi.fn(async () => khoiSse(parts([{ text: 'ok' }])));
    vi.stubGlobal('fetch', f);

    await gom({ userId: 'u-1' });
    expect(bodyCuaLanGoi(f, 0).tools[0].functionDeclarations.map((d: { name: string }) => d.name)).toEqual(['traCuuHeThong']);

    await gom({ allowedModules: ['rates'], disabledFeatures: ['cof'] });
    expect(bodyCuaLanGoi(f, 1).tools[0].functionDeclarations.map((d: { name: string }) => d.name)).toContain('traCuuLaiSuatVaCof');

    await gom({ allowedModules: ['rates'], disabledFeatures: ['rate-quote', 'cof'] });
    expect(bodyCuaLanGoi(f, 2).tools[0].functionDeclarations.map((d: { name: string }) => d.name)).not.toContain('traCuuLaiSuatVaCof');

    await gom({ allowedModules: ['tools'], disabledFeatures: ['service-fees', 'card-policies', 'mdsdv'] });
    expect(bodyCuaLanGoi(f, 3).tools[0].functionDeclarations.map((d: { name: string }) => d.name)).toContain('traCuuQuyDinhNghiepVu');

    await gom({ allowedModules: ['tools'], disabledFeatures: ['service-fees', 'card-policies', 'mdsdv', 'blog'] });
    expect(bodyCuaLanGoi(f, 4).tools[0].functionDeclarations.map((d: { name: string }) => d.name)).not.toContain('traCuuQuyDinhNghiepVu');
  });

  it('tài khoản chỉ có quyền kho nhận cả công cụ đọc và đề xuất ghi', async () => {
    m.kho.mockResolvedValue([CHU_DE]);
    const f = vi.fn(async () => khoiSse(parts([{ text: 'ok' }])));
    vi.stubGlobal('fetch', f);
    await gom({ currentPath: '/tools/inventory', allowedModules: ['inventory'], userId: 'u-1', onProposeAction: vi.fn() });
    const names = bodyCuaLanGoi(f, 0).tools[0].functionDeclarations.map((tool: { name: string }) => tool.name);
    expect(names).toEqual(expect.arrayContaining(['docDanhMucCrm', 'deXuatCapNhatDuLieu']));
  });
});
