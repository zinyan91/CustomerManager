// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react';

const m = vi.hoisted(() => ({
  send: vi.fn(),
  extract: vi.fn(),
  find: vi.fn(),
  record: vi.fn(),
  word: vi.fn(),
  directory: vi.fn(),
  contracts: vi.fn(),
  saveContract: vi.fn(),
  assets: vi.fn(),
  mortgages: vi.fn(),
}));

vi.mock('../../../lib/api/customerApi', () => ({ fetchCustomersStrictAPI: m.directory }));
vi.mock('../../../lib/api/creditContractApi', () => ({ fetchAllCreditContractsAPI: m.contracts, saveCreditContractAPI: m.saveContract }));
vi.mock('../../../lib/api/collateralApi', () => ({ fetchCollateralsByCustomerAPI: m.assets }));
vi.mock('../../../lib/api/mortgageContractApi', () => ({ fetchMortgageContractsAPI: m.mortgages }));
vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1' }, can: () => false }),
}));
vi.mock('../../../hooks/useAiAssistant', () => ({
  useAiAssistant: () => ({
    threads: [], activeThreadId: null, messages: [], isStreaming: false, streamingText: '', attachedDoc: null,
    model: 'gemini-test', error: null, setModel: vi.fn(), setAttachedDoc: vi.fn(), sendMessage: m.send,
    stopStreaming: vi.fn(), clearMessages: vi.fn(), createNewThread: vi.fn(), selectThread: vi.fn(),
    deleteThread: vi.fn(), askAboutDocument: vi.fn(),
  }),
}));
vi.mock('../../../lib/ai/creditExtract', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../lib/ai/creditExtract')>()),
  extractCreditProfiles: async (...args: unknown[]) => [await m.extract(...args)].flat(),
}));
vi.mock('../../../lib/api/creditIntakeApi', () => ({
  findCustomerForIntake: m.find,
  recordCreditIntake: m.record,
}));

vi.mock('../../../lib/ai/wordText', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../lib/ai/wordText')>()),
  fileToWordAttachment: m.word,
}));

import { AiChatDialog } from '../AiChatDialog';

const PLACEHOLDER = 'Nhập câu hỏi hoặc kéo thả tệp vào đây...';
const EXTRACTION = {
  customer: {
    cif: '12345678', fullName: 'Nguyễn Văn An', nationalId: '079090123456', idCardIssueDate: '2021-03-15', idCardIssuePlace: 'Cục CSQLHC',
    phone: '0901234567', email: '', address: '12 Lê Lợi', accountNumber: '', maritalStatus: 'Độc thân',
    spouseName: '', spouseNationalId: '', spousePhone: '', monthlyIncome: null,
  },
  collaterals: [
    { assetCode: 'CT-001', assetType: 'Bất động sản đất ở', address: 'Thửa 12', ownerName: 'Nguyễn Văn An', appraisedValue: 2500000000, appraisalDate: '2026-09-10', tenorMonths: 12, ltvPercent: 80, note: '' },
    { assetCode: 'CT-002', assetType: 'Phương tiện vận tải', address: '51A-123.45', ownerName: 'Lê Văn C', appraisedValue: 800000000, appraisalDate: '', tenorMonths: 12, ltvPercent: 70, note: '' },
  ],
};

beforeEach(() => {
  m.send.mockReset().mockResolvedValue(undefined);
  m.extract.mockReset().mockResolvedValue(structuredClone(EXTRACTION));
  m.directory.mockReset().mockResolvedValue([]);
  m.find.mockReset().mockResolvedValue(null);
  m.word.mockReset().mockImplementation(async (f: File) => ({ id: `word_${f.name}`, name: f.name, mimeType: 'word', size: 1, base64Data: '', textData: 'Họ tên | Nguyễn Văn An' }));
  m.record.mockReset().mockResolvedValue({
    customerId: 7, customerName: 'NGUYỄN VĂN AN', customerAction: 'created', written: { FullName: 'NGUYỄN VĂN AN' }, filled: [],
    collaterals: [{ index: 0, ok: true, action: 'created' }, { index: 1, ok: true, action: 'created' }],
  });
});
afterEach(cleanup);

const textarea = () => screen.getByPlaceholderText(PLACEHOLDER);
const pdf = () => new File(['%PDF-1.4'], 'to-trinh.pdf', { type: 'application/pdf' });

async function openCard() {
  render(<AiChatDialog isOpen onClose={() => {}} canRecordDocs={false} />);
  fireEvent.drop(textarea(), { dataTransfer: { types: ['Files'], files: [pdf()] } });
  await screen.findByText('to-trinh.pdf');
  fireEvent.click(screen.getByRole('button', { name: 'Nhập hồ sơ tín dụng' }));
  await screen.findByLabelText('Họ tên');
}

describe('Chat AI - nhập hồ sơ tín dụng', () => {
  it.each(['CTD_TO TRINH CAP TIN DUNG.pdf', 'TTr_KH.pdf', 'PL_PHAP LY KHACHHANG.pdf', 'Tờ trình.pdf', 'Tờ trình thẩm định và phê duyệt.pdf', 'CCCD.pdf', 'Căn cước.pdf'])('gửi %s để quét mà không cần nhập chữ', async name => {
    render(<AiChatDialog isOpen onClose={() => {}} canRecordDocs={false} />);
    const file = new File(['%PDF-1.4'], name, { type: 'application/pdf' });
    fireEvent.drop(textarea(), { dataTransfer: { types: ['Files'], files: [file] } });
    await screen.findByText(name);
    expect(m.extract).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTitle('Gửi tin nhắn'));
    await screen.findByLabelText('Họ tên');
    expect(m.extract).toHaveBeenCalledWith(expect.objectContaining({ name }), 'gemini-test');
    expect(m.record).not.toHaveBeenCalled();
  });
  it('duyệt độc lập hai khách hàng trùng tên trong cùng tệp', async () => {
    m.extract.mockResolvedValue(['001', '01'].map(cif => ({
      documentType: 'identity', customer: { ...EXTRACTION.customer, nationalId: '', cif, spouseName: 'Người khác', spouseNationalId: '000000000009' }, collaterals: [],
    })));
    render(<AiChatDialog isOpen onClose={() => {}} canRecordDocs={false} />);
    fireEvent.drop(textarea(), { dataTransfer: { types: ['Files'], files: [pdf()] } });
    await screen.findByText('to-trinh.pdf');
    fireEvent.click(screen.getByRole('button', { name: 'Nhập hồ sơ tín dụng' }));
    const inputs = await screen.findAllByLabelText('Mã CIF');
    expect(inputs.map(el => (el as HTMLInputElement).value)).toEqual(['001', '01']);
    expect(m.find).toHaveBeenCalledTimes(2);
    expect(m.record).not.toHaveBeenCalled();
  });

  it('có cho cả tài khoản thường; AI đọc tệp, không trả lời trong chat', async () => {
    await openCard();
    expect(m.extract).toHaveBeenCalledWith(expect.objectContaining({ name: 'to-trinh.pdf' }), 'gemini-test');
    expect(m.send).not.toHaveBeenCalled();
    expect((screen.getByLabelText('Họ tên') as HTMLInputElement).value).toBe('Nguyễn Văn An');
    expect((screen.getByLabelText('Mã CIF') as HTMLInputElement).value).toBe('12345678');
    expect(screen.getByLabelText('Tài sản 1')).toBeTruthy();
    expect(screen.getByLabelText('Tài sản 2')).toBeTruthy();
  });

  it('khách hàng chưa có thì báo sẽ tạo mới', async () => {
    await openCard();
    expect(await screen.findByText('Chưa có, sẽ tạo khách hàng mới')).toBeTruthy();
    expect(m.find).toHaveBeenCalledWith('12345678', '079090123456');
  });

  it('khách hàng đã có thì báo rõ khớp theo gì và chỉ điền ô trống', async () => {
    m.find.mockResolvedValue({ customer: { Id: 7, FullName: 'NGUYỄN VĂN AN' }, by: 'cif' });
    await openCard();
    expect(await screen.findByText('Đã có thông tin')).toBeTruthy();
  });

  it('CIF và CCCD thuộc hai người khác nhau: hiện lỗi từ hệ thống, không đoán', async () => {
    m.find.mockRejectedValue(new Error('CIF 123 thuộc khách hàng AN nhưng CCCD 079 thuộc khách hàng BÌNH.'));
    await openCard();
    expect((await screen.findByText(/CIF 123 thuộc khách hàng AN nhưng CCCD/)).textContent).toBeTruthy();
  });

  it('AI chưa tự ghi: chỉ khi bấm Ghi vào hệ thống mới gọi ghi, kèm các trường đã sửa', async () => {
    await openCard();
    await screen.findByText('Chưa có, sẽ tạo khách hàng mới');
    expect(m.record).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Số điện thoại'), { target: { value: '0912345678' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ghi vào hệ thống' }));

    expect(await screen.findByText('Đã tạo mới')).toBeTruthy();
    expect(m.record).toHaveBeenCalledTimes(1);
    const arg = m.record.mock.calls[0][0];
    expect(arg.customer).toMatchObject({ fullName: 'Nguyễn Văn An', phone: '0912345678', cif: '12345678' });
    expect(arg.collaterals).toHaveLength(2);
    expect(arg.skip.size).toBe(0);
    expect(screen.getByText('CT-002')).toBeTruthy();
  });

  it('thiếu CIF khi tạo khách hàng mới: khóa nút và nói rõ thiếu gì', async () => {
    m.extract.mockResolvedValue({ ...structuredClone(EXTRACTION), customer: { ...EXTRACTION.customer, cif: '' } });
    await openCard();
    const btn = screen.getByRole('button', { name: 'Ghi vào hệ thống' }) as HTMLButtonElement;
    await waitFor(() => expect(btn.disabled).toBe(true));
    expect(screen.getByText(/Nhập mã CIF khách hàng/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Mã CIF'), { target: { value: '999' } });
    await waitFor(() => expect(btn.disabled).toBe(false));
  });

  it('khách hàng đã có thì không cần CIF trong hồ sơ', async () => {
    m.extract.mockResolvedValue({ ...structuredClone(EXTRACTION), customer: { ...EXTRACTION.customer, cif: '' } });
    m.find.mockResolvedValue({ customer: { Id: 7, FullName: 'NGUYỄN VĂN AN' }, by: 'nationalId' });
    await openCard();
    const btn = screen.getByRole('button', { name: 'Ghi vào hệ thống' }) as HTMLButtonElement;
    await waitFor(() => expect(btn.disabled).toBe(false));
  });

  it('thiếu giá trị định giá: khóa nút và chỉ rõ tài sản nào', async () => {
    const data = structuredClone(EXTRACTION);
    data.collaterals[1].appraisedValue = null as unknown as number;
    m.extract.mockResolvedValue(data);
    await openCard();
    await waitFor(() => expect(screen.getByText('Tài sản 2: nhập giá trị định giá.')).toBeTruthy());
    expect((screen.getByRole('button', { name: 'Ghi vào hệ thống' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('bỏ một tài sản thì chỉ ghi các tài sản còn lại', async () => {
    await openCard();
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ tài sản 2' }));
    expect(screen.queryByLabelText('Tài sản 2')).toBeNull();
    await screen.findByText('Chưa có, sẽ tạo khách hàng mới');
    fireEvent.click(screen.getByRole('button', { name: 'Ghi vào hệ thống' }));
    await waitFor(() => expect(m.record).toHaveBeenCalled());
    expect(m.record.mock.calls[0][0].collaterals).toHaveLength(1);
  });

  it('chủ tài sản khác người vay thì cảnh báo trên đúng tài sản đó', async () => {
    await openCard();
    expect(within(screen.getByLabelText('Tài sản 2')).getByRole('note').textContent).toMatch(/chủ tài sản là Lê Văn C, khác người vay/);
    expect(within(screen.getByLabelText('Tài sản 1')).queryByRole('note')).toBeNull();
  });

  it('một tài sản lỗi: giữ thẻ mở, nói rõ lỗi, tài sản đã lưu bị khóa; ghi lại không lưu trùng', async () => {
    m.record.mockResolvedValueOnce({
      customerId: 7, customerName: 'NGUYỄN VĂN AN', customerAction: 'created', written: { FullName: 'NGUYỄN VĂN AN' }, filled: [],
      collaterals: [{ index: 0, ok: true, action: 'created' }, { index: 1, ok: false, error: 'Mã chứng thư TSĐB đã tồn tại' }],
    });
    await openCard();
    await screen.findByText('Chưa có, sẽ tạo khách hàng mới');
    fireEvent.click(screen.getByRole('button', { name: 'Ghi vào hệ thống' }));

    expect((await screen.findByRole('alert')).textContent).toMatch(/Chưa lưu được 1 tài sản\. Tài sản 2: Mã chứng thư TSĐB đã tồn tại/);
    expect(within(screen.getByLabelText('Tài sản 1')).getByText('Đã lưu')).toBeTruthy();
    expect((within(screen.getByLabelText('Tài sản 1')).getByLabelText('Mã tài sản') as HTMLInputElement).disabled).toBe(true);
    expect(screen.queryByText('Đã cập nhật')).toBeNull();

    m.record.mockResolvedValueOnce({
      customerId: 7, customerName: 'NGUYỄN VĂN AN', customerAction: 'unchanged', filled: [],
      collaterals: [{ index: 1, ok: true, action: 'created' }],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ghi vào hệ thống' }));
    expect(await screen.findByText('Đã cập nhật')).toBeTruthy();
    expect([...m.record.mock.calls[1][0].skip]).toEqual([0]);
  });

  it('lỗi khi lưu khách hàng: hiện lỗi, giữ nguyên các trường, cho bấm lại', async () => {
    m.record.mockRejectedValueOnce(new Error('Mã CIF "12345678" đã tồn tại trên hệ thống (thuộc KH: AN)!'));
    await openCard();
    await screen.findByText('Chưa có, sẽ tạo khách hàng mới');
    fireEvent.click(screen.getByRole('button', { name: 'Ghi vào hệ thống' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/đã tồn tại trên hệ thống/);
    expect((screen.getByLabelText('Họ tên') as HTMLInputElement).value).toBe('Nguyễn Văn An');
    expect((screen.getByRole('button', { name: 'Ghi vào hệ thống' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('khách hàng đã có và được điền thêm ô: tóm tắt nêu các ô đã điền', async () => {
    m.find.mockResolvedValue({ customer: { Id: 7, FullName: 'NGUYỄN VĂN AN' }, by: 'cif' });
    m.record.mockResolvedValue({
      customerId: 7, customerName: 'NGUYỄN VĂN AN', customerAction: 'updated', written: { NationalId: '079090123456', Address: '12 Lê Lợi' }, filled: ['Số CCCD', 'Địa chỉ'],
      collaterals: [{ index: 0, ok: true, action: 'updated' }, { index: 1, ok: true, action: 'created' }],
    });
    await openCard();
    await screen.findByText('Đã có thông tin');
    fireEvent.click(screen.getByRole('button', { name: 'Ghi vào hệ thống' }));
    expect(await screen.findByText('Đã cập nhật')).toBeTruthy();
    expect(screen.getByText('079090123456')).toBeTruthy();
    expect(screen.getByText('12 Lê Lợi')).toBeTruthy();
    expect(screen.queryByText('NGUYỄN VĂN AN')).toBeNull();
  });

  it('AI đọc tệp lỗi: hiện lỗi, không có thẻ giả', async () => {
    m.extract.mockRejectedValue(new Error('Chưa cấu hình khóa Gemini nên AI không đọc được tệp.'));
    render(<AiChatDialog isOpen onClose={() => {}} canRecordDocs={false} />);
    fireEvent.drop(textarea(), { dataTransfer: { types: ['Files'], files: [pdf()] } });
    await screen.findByText('to-trinh.pdf');
    fireEvent.click(screen.getByRole('button', { name: 'Nhập hồ sơ tín dụng' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Chưa cấu hình khóa Gemini/);
    expect(screen.queryByLabelText('Họ tên')).toBeNull();
  });

  it('bỏ đề xuất thì thẻ biến mất mà không ghi gì', async () => {
    await openCard();
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ đề xuất' }));
    expect(screen.queryByLabelText('Họ tên')).toBeNull();
    expect(m.record).not.toHaveBeenCalled();
  });

  it('sửa CIF rồi rời ô thì tra lại khách hàng', async () => {
    await openCard();
    await screen.findByText('Chưa có, sẽ tạo khách hàng mới');
    m.find.mockResolvedValue({ customer: { Id: 9, FullName: 'KHÁC' }, by: 'cif' });
    fireEvent.change(screen.getByLabelText('Mã CIF'), { target: { value: '555' } });
    fireEvent.blur(screen.getByLabelText('Mã CIF'));
    expect(await screen.findByText('Đã có thông tin')).toBeTruthy();
    expect(m.find).toHaveBeenLastCalledWith('555', '079090123456');
  });

  it('tờ trình là tệp Word: AI nhận nội dung dạng chữ (không phải tệp nhị phân) và vẫn ra thẻ để ghi', async () => {
    render(<AiChatDialog isOpen onClose={() => {}} canRecordDocs={false} />);
    const docx = new File(['PK'], 'to-trinh.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    fireEvent.drop(textarea(), { dataTransfer: { types: ['Files'], files: [docx] } });
    await screen.findByText('to-trinh.docx');
    fireEvent.click(screen.getByRole('button', { name: 'Nhập hồ sơ tín dụng' }));
    await screen.findByLabelText('Họ tên');
    const sent = m.extract.mock.calls[0][0];
    expect(sent).toMatchObject({ name: 'to-trinh.docx', base64Data: '' });
    expect(sent.textData).toContain('Nguyễn Văn An');
    expect(m.send).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Ghi vào hệ thống' }));
    await waitFor(() => expect(m.record).toHaveBeenCalledTimes(1));
  });

  it('đọc tệp Word lỗi khi nhập hồ sơ: báo lỗi, không tạo thẻ, không gọi AI', async () => {
    m.word.mockRejectedValue(new Error('Không đọc được tệp Word "to-trinh.docx": hỏng'));
    render(<AiChatDialog isOpen onClose={() => {}} canRecordDocs={false} />);
    fireEvent.drop(textarea(), { dataTransfer: { types: ['Files'], files: [new File(['PK'], 'to-trinh.docx')] } });
    await screen.findByText('to-trinh.docx');
    fireEvent.click(screen.getByRole('button', { name: 'Nhập hồ sơ tín dụng' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Không đọc được tệp Word/);
    expect(m.extract).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Họ tên')).toBeNull();
  });
});

it('chỉ lưu KH khi tài sản thiếu giá trị và giữ bản nháp tài sản', async () => {
  const data = structuredClone(EXTRACTION);
  data.customer.spouseName = 'Lê Thị Bình';
  data.collaterals[0].ownerName = 'NGUYỄN VĂN AN - LÊ THỊ BÌNH';
  data.collaterals[0].appraisedValue = 0;
  m.extract.mockResolvedValue(data);
  m.record.mockResolvedValueOnce({ customerId: 7, customerName: 'AN', customerAction: 'created', written: { FullName: 'NGUYỄN VĂN AN' }, filled: [], collaterals: [] });
  await openCard();
  expect(within(screen.getByLabelText('Tài sản 1')).queryByRole('note')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Chỉ lưu KH' }));
  expect(await screen.findByText('Đã tạo mới')).toBeTruthy();
  expect(m.record.mock.calls[0][0].collaterals).toEqual([]);
  expect(screen.queryByLabelText('Tài sản 2')).toBeNull();
  expect(screen.queryByText(/Tài sản bảo đảm/)).toBeNull();
  expect(screen.queryByLabelText('Họ tên')).toBeNull();
  expect(screen.getByText('NGUYỄN VĂN AN')).toBeTruthy();
});

it('lưu tiếp tài sản theo đúng khách hàng đã lưu', async () => {
  m.record.mockResolvedValueOnce({ customerId: 7, customerName: 'AN', customerAction: 'created', written: { FullName: 'NGUYỄN VĂN AN' }, filled: [], collaterals: [] });
  await openCard();
  fireEvent.click(screen.getByRole('button', { name: 'Chỉ lưu KH' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Mở lại bản nháp' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Lưu tài sản' }));
  await screen.findByText('CT-002');
  expect(m.record.mock.calls[1][0].savedCustomerId).toBe(7);
  expect(m.record.mock.calls[1][0].collaterals).toHaveLength(2);
});

it('chỉ lưu KH thì một tin nhắn chỉ hiện dữ liệu vừa cập nhật', async () => {
  m.find.mockResolvedValue({ customer: { Id: 7, FullName: 'AN' }, by: 'cif' });
  m.record.mockResolvedValueOnce({
    customerId: 7, customerName: 'AN', customerAction: 'updated',
    written: { BirthDate: '1990-04-09', MonthlyIncome: 12000000, SpouseNationalId: '012345678901' },
    collaterals: [],
  });
  await openCard();
  await screen.findByText('Đã có thông tin');
  fireEvent.click(screen.getByRole('button', { name: 'Chỉ lưu KH' }));
  const message = (await screen.findByText('Đã cập nhật')).closest('article')!;
  expect(within(message).getAllByRole('definition')).toHaveLength(3);
  expect(message.textContent).toContain('09/04/1990');
  expect(message.textContent).toContain('12.000.000 ₫');
  expect(message.textContent).toContain('012345678901');
  expect(screen.queryByText(/Tài sản|điền thêm|12 Lê Lợi/)).toBeNull();
});

it('tờ trình chỉ hiện khách hàng và hôn phối', async () => {
  m.extract.mockResolvedValue({ ...structuredClone(EXTRACTION), documentType: 'proposal', collaterals: [] });
  await openCard();
  expect(screen.queryByLabelText('Tài sản bảo đảm')).toBeNull();
  expect(screen.getByLabelText('CCCD vợ / chồng')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Lưu KH' }));
  expect(m.record.mock.calls[0][0].collaterals).toEqual([]);
});

it('gửi kết quả định giá chỉ cho lưu tài sản vào khách hàng đã có', async () => {
  m.extract.mockResolvedValue({ ...structuredClone(EXTRACTION), documentType: 'valuation' });
  m.find.mockResolvedValue({ customer: { Id: 7, FullName: 'NGUYỄN VĂN AN' }, by: 'cif' });
  render(<AiChatDialog isOpen onClose={() => {}} canRecordDocs={false} />);
  const file = new File(['%PDF-1.4'], 'KQĐG_123.pdf', { type: 'application/pdf' });
  fireEvent.drop(textarea(), { dataTransfer: { types: ['Files'], files: [file] } });
  await screen.findByText(file.name);
  fireEvent.click(screen.getByTitle('Gửi tin nhắn'));
  await screen.findByText('Đã có thông tin');
  expect(screen.queryByLabelText('Họ tên')).toBeNull();
  expect(screen.queryByText('Chỉ lưu KH')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Lưu tài sản' }));
  expect(m.record.mock.calls[0][0]).toMatchObject({documentType:'valuation', savedCustomerId:7});
});

describe('Hồ sơ pháp lý vợ chồng', () => {
  async function attachCouple(ids: string[]) {
    const customer = { ...EXTRACTION.customer, cif: '', fullName: 'Người A', nationalId: '000000000001',
      spouseName: 'Người B', spouseNationalId: '000000000002', spousePhone: '0900000002',
      spouseAddress: 'Địa chỉ B', spouseBirthDate: '1990-01-02', maritalStatus: 'Đã kết hôn' };
    m.extract.mockResolvedValue({ documentType: 'identity', customer, collaterals: [] });
    m.find.mockImplementation(async (_, nationalId) => ids.includes(nationalId)
      ? { customer: { Id: ids.indexOf(nationalId) + 1, NationalId: nationalId, CifKh: 'C' + nationalId.slice(-1) }, by: 'nationalId' } : null);
    render(<AiChatDialog isOpen onClose={() => {}} />);
    const file = new File(['%PDF-1.4'], 'PL_PHAP LY KHACHHANG.pdf', { type: 'application/pdf' });
    fireEvent.drop(textarea(), { dataTransfer: { types: ['Files'], files: [file] } });
    await screen.findByText(file.name);
    fireEvent.click(screen.getByTitle('Gửi tin nhắn'));
    await screen.findByLabelText('Họ tên');
    await waitFor(() => expect(m.find).toHaveBeenCalledWith('', customer.spouseNationalId));
    expect(m.record).not.toHaveBeenCalled();
  }

  it('nhận người thứ hai theo tên không dấu khi CRM chưa có CCCD', async () => {
    m.directory.mockResolvedValue([{ Id: 8, FullName: 'NGUOI B', CifKh: '00018', NationalId: null }]);
    await attachCouple([]);
    await screen.findByText('Đã có thông tin');
    expect(screen.getByDisplayValue('00018')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Lưu KH' }));
    expect(m.record.mock.calls[0][0]).toMatchObject({ expectedCustomerId: 8, customer: {
      fullName: 'Người B', cif: '00018', nationalId: '000000000002', spouseNationalId: '000000000001',
    } });
  });

  it('chọn CIF của người thứ hai mà vẫn giữ CCCD từ hồ sơ', async () => {
    const rows = ['001', '01'].map((CifKh, Id) => ({ Id: Id + 1, CifKh, FullName: 'NGUOI B', NationalId: null }));
    m.directory.mockResolvedValue(rows);
    await attachCouple([]);
    const choices = await screen.findByLabelText('Chọn CIF khách hàng');
    m.find.mockResolvedValue({ customer: rows[1], by: 'cif' });
    fireEvent.change(choices, { target: { value: '2' } });
    await screen.findByText('Đã có thông tin');
    expect((screen.getByLabelText('Số CCCD') as HTMLInputElement).value).toBe('000000000002');
    expect((screen.getByLabelText('Mã CIF') as HTMLInputElement).value).toBe('01');
    expect(m.record).not.toHaveBeenCalled();
  });

  it('người thứ hai có trong CRM thì điền đúng cả hai người trước khi lưu', async () => {
    await attachCouple(['000000000002']);
    await screen.findByText('Đã có thông tin');
    expect((screen.getByLabelText('Họ tên') as HTMLInputElement).value).toBe('Người B');
    fireEvent.click(screen.getByRole('button', { name: 'Lưu KH' }));
    expect(m.record.mock.calls[0][0].customer).toMatchObject({ fullName: 'Người B', cif: 'C2',
      phone: '0900000002', birthDate: '1990-01-02', address: 'Địa chỉ B', spouseName: 'Người A',
      spouseNationalId: '000000000001', spouseAddress: '12 Lê Lợi' });
  });

  it.each([true, false])('yêu cầu chọn khi cả hai cùng có hoặc cùng chưa có hồ sơ (%s)', async both => {
    await attachCouple(both ? ['000000000001', '000000000002'] : []);
    await screen.findByText('Chọn khách hàng');
    expect((screen.getByRole('button', { name: 'Lưu KH' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByRole('combobox', { name: 'Khách hàng chính' }), { target: { value: 'second' } });
    await waitFor(() => expect((screen.getByLabelText('Họ tên') as HTMLInputElement).value).toBe('Người B'));
    expect(m.record).not.toHaveBeenCalled();
  });
});

it('nhận cùng lúc hai HĐTD, KQĐG thiếu CCCD và giấy tờ tùy thân, tra lại sau khi lưu KH', async () => {
  const id = '000000000012';
  const customer = { ...EXTRACTION.customer, nationalId: id, fullName: 'Trần Văn An', spouseName: '', spouseNationalId: '' };
  const row = { Id: 7, NationalId: id, CifKh: customer.cif, FullName: customer.fullName };
  let created = false;
  m.directory.mockImplementation(async () => created ? [row] : []);
  m.find.mockImplementation(async () => created ? { customer: row, by: 'nationalId' } : null);
  m.record.mockImplementation(async () => {
    created = true;
    return { customerId: 7, customerName: row.FullName, customerAction: 'created', written: { FullName: row.FullName }, filled: [], collaterals: [] };
  });
  m.contracts.mockResolvedValue([{ Id: 1, CustomerId: 7, HdtdNumber: 'HS_1' }]);
  m.assets.mockResolvedValue([{ Id: 4, CustomerId: 7, AssetCode: 'TS04' }]);
  m.mortgages.mockResolvedValue([{ Id: 5, CustomerId: 7, MortgageNumber: 'M01', CollateralIds: [4], CreditContractIds: [] }]);
  m.extract.mockImplementation(async ({ name }) => {
    if (name.startsWith('CCCD')) return { customer, documentType: 'identity', collaterals: [] };
    if (name.startsWith('KQ')) return { customer: { ...customer, fullName: 'TRAN VAN AN', nationalId: '', cif: '' },
      documentType: 'valuation', collaterals: [{ ...EXTRACTION.collaterals[0], assetType: 'Loại 1' }] };
    const limit = name.includes('HAN MUC');
    return { customer, documentType: 'contract', collaterals: [], contract: {
      amount: 3000000, months: 60, number: limit ? 'HS_1' : 'HS_2', method: limit ? 'Hạn mức tín dụng' : 'Cho vay từng lần',
      borrowers: [{ name: 'TRAN VAN AN', nationalId: '', cif: '' }], mortgages: [{ number: 'M01' }], assetCodes: [],
    } };
  });
  render(<AiChatDialog isOpen onClose={() => {}} />);
  const files = ['CTD _ HDTD HAN MUC.pdf', 'KQĐG.pdf', 'CTD _ HDTD TUNG LAN.pdf', 'CCCD.pdf']
    .map(name => new File(['%PDF-1.4'], name, { type: 'application/pdf' }));
  fireEvent.drop(textarea(), { dataTransfer: { types: ['Files'], files } });
  await screen.findByText('CCCD.pdf');
  fireEvent.click(screen.getByTitle('Gửi tin nhắn'));
  await screen.findByRole('button', { name: 'Lưu KH' });
  await waitFor(() => expect(m.find).toHaveBeenCalledWith(customer.cif, id));
  expect(m.extract).toHaveBeenCalledTimes(4);
  expect(m.record).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Lưu KH' }));
  await screen.findByText('HĐTD đã có');
  expect(screen.getByText('HĐTD mới')).toBeTruthy();
  expect(screen.getAllByText('TSBĐ TS04')).toHaveLength(2);
  m.saveContract.mockReset().mockResolvedValue({ Id: 9 });
  expect(screen.getAllByRole('button', { name: 'Lưu HĐTD' })).toHaveLength(2);
  expect(m.saveContract).not.toHaveBeenCalled();
  fireEvent.click(screen.getAllByRole('button', { name: 'Lưu HĐTD' })[1]);
  await screen.findByText('Đã lưu HĐTD HS_2');
  expect(m.saveContract).toHaveBeenCalledWith(expect.objectContaining({
    HdtdNumber: 'HS_2', CustomerId: 7, ContractAmount: 3000000, LoanTenorMonths: 60, CollateralIds: '4',
  }));
  await screen.findByText('HĐTD đã có');
  fireEvent.change(await screen.findByRole('spinbutton', { name: 'Kỳ hạn (tháng)' }), { target: { value: '12' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu HĐTD' }));
  await screen.findByText('Đã cập nhật HĐTD HS_1');
  expect(m.saveContract).toHaveBeenLastCalledWith(expect.objectContaining({ Id: 1, LoanTenorMonths: 12 }));
  expect((screen.getByRole('button', { name: 'Lưu tài sản' }) as HTMLButtonElement).disabled).toBe(false);
  expect(m.record).toHaveBeenCalledTimes(1);
  expect(m.send).not.toHaveBeenCalled();
});

it('chọn CIF cho hai khách trùng tên khi KQĐG không ghi số giấy tờ', async () => {
  const rows = ['01', '001'].map((CifKh, index) => ({
    Id: index + 1, FullName: 'Nguyễn Thành Đạt', NationalId: '00000000000' + (index + 1), CifKh,
  }));
  m.directory.mockResolvedValue(rows);
  m.find.mockImplementation(async cif => ({ customer: rows.find(c => c.CifKh === cif), by: 'cif' }));
  m.extract.mockResolvedValue({ documentType: 'valuation',
    customer: { ...EXTRACTION.customer, fullName: 'NGUYEN THANH DAT', cif: '', nationalId: '' },
    collaterals: [{ ...EXTRACTION.collaterals[0], assetType: 'Loại 1' }] });
  render(<AiChatDialog isOpen onClose={() => {}} />);
  const file = new File(['%PDF-1.4'], 'KQDG.pdf', { type: 'application/pdf' });
  fireEvent.drop(textarea(), { dataTransfer: { types: ['Files'], files: [file] } });
  await screen.findByText(file.name);
  fireEvent.click(screen.getByTitle('Gửi tin nhắn'));
  const choice = await screen.findByRole('combobox', { name: 'Chọn CIF người vay' });
  expect(screen.queryByRole('alert')).toBeNull();
  expect((screen.getByRole('button', { name: 'Lưu tài sản' }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(choice, { target: { value: '2' } });
  await screen.findByText('Đã có thông tin');
  expect(m.find).toHaveBeenCalledWith('001', '000000000002');
  expect(m.record).not.toHaveBeenCalled();
});
