// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';

const m = vi.hoisted(() => ({
  send: vi.fn(),
  extract: vi.fn(),
  check: vi.fn(),
  programs: vi.fn(),
  data: vi.fn(),
  create: vi.fn(),
  admin: true,
}));

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1' }, can: () => false, isAdmin: m.admin }),
}));
vi.mock('../../../hooks/useAiAssistant', () => ({
  useAiAssistant: () => ({
    threads: [], activeThreadId: null, messages: [], isStreaming: false, streamingText: '', attachedDoc: null,
    model: 'gemini-test', error: null, setModel: vi.fn(), setAttachedDoc: vi.fn(), sendMessage: m.send,
    stopStreaming: vi.fn(), clearMessages: vi.fn(), createNewThread: vi.fn(), selectThread: vi.fn(),
    deleteThread: vi.fn(), askAboutDocument: vi.fn(),
  }),
}));
vi.mock('../../../lib/ai/rateProgramExtract', () => ({ extractRateProgram: m.extract, checkRateExtraction: m.check }));
vi.mock('../../../lib/api/rateQuoteApi', () => ({ fetchRateProgramsAPI: m.programs }));
vi.mock('../../../lib/api/rateProgramDraftApi', () => ({ fetchRateProgramDataAPI: m.data, createDraftFromDataAPI: m.create }));

import { AiChatDialog } from '../AiChatDialog';

const PREVIOUS = { Id: 3, Kind: 'cho_vay_ngan_han', DocumentNumber: '100/TB', Name: 'Ngắn hạn', EffectiveFrom: '2026-09-01', EffectiveTo: null, SourceVerified: true };
const tier = (rate: number) => ({ PackageCode: null, Label: 'Cố định 6 tháng', FixedMonths: 6, MinTenorMonths: null, MinFeeRatio: null, RateAnnual: rate, Note: null });
const EXTRACTION = {
  kind: 'cho_vay_ngan_han',
  data: {
    program: { DocumentNumber: '200/TB', Name: 'Ngắn hạn', DocumentDate: null, EffectiveFrom: '2026-12-01', EffectiveTo: null },
    sections: { loanTiers: [tier(0.0845)], prepaymentFees: [], feeOptions: [], conditions: [] },
  },
  uncertain: [],
};

beforeEach(() => {
  m.admin = true;
  m.send.mockReset();
  m.extract.mockReset().mockResolvedValue(structuredClone(EXTRACTION));
  m.check.mockReset().mockResolvedValue([{ where: 'Bảng lãi, dòng 1', document: '8,5', extracted: '8.45' }]);
  m.programs.mockReset().mockResolvedValue([PREVIOUS]);
  m.data.mockReset().mockResolvedValue({ program: PREVIOUS, sections: { loanTiers: [tier(0.09)], prepaymentFees: [], feeOptions: [], conditions: [] } });
  m.create.mockReset().mockResolvedValue(9);
});
afterEach(cleanup);

const textarea = () => screen.getByPlaceholderText('Nhập câu hỏi hoặc kéo thả tệp vào đây...');
const pdf = () => new File(['%PDF-1.4'], 'cong-van.pdf', { type: 'application/pdf' });

async function drop() {
  render(<AiChatDialog isOpen onClose={() => {}} canRecordDocs={false} />);
  fireEvent.drop(textarea(), { dataTransfer: { types: ['Files'], files: [pdf()] } });
  await screen.findByText('cong-van.pdf');
}

describe('Chat AI - nhập công văn lãi suất', () => {
  it('tài khoản không phải admin không thấy lựa chọn', async () => {
    m.admin = false;
    await drop();
    expect(screen.queryByRole('button', { name: 'Nhập công văn lãi suất' })).toBeNull();
  });

  it('AI đọc, so với kỳ trước, soát lại; chỉ khi bấm Ghi bản nháp mới ghi', async () => {
    await drop();
    fireEvent.click(screen.getByRole('button', { name: 'Nhập công văn lãi suất' }));
    expect(await screen.findByText(/văn bản ghi/)).toBeTruthy();
    expect(m.send).not.toHaveBeenCalled();
    expect(m.check).toHaveBeenCalled();
    // Ô lãi suất khác kỳ trước hiện trong bảng so sánh
    expect(screen.getByText('9%')).toBeTruthy();
    expect(screen.getByText('8,45%')).toBeTruthy();
    expect(m.create).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Ghi bản nháp' }));
    await waitFor(() => expect(m.create).toHaveBeenCalledWith(expect.objectContaining({ Id: 3 }), EXTRACTION.data));
    expect(await screen.findByText(/Đã ghi bản nháp, chưa dùng chào khách/)).toBeTruthy();
  });

  it('chưa có kỳ trước đã xác nhận thì không cho ghi', async () => {
    m.programs.mockResolvedValue([]);
    await drop();
    fireEvent.click(screen.getByRole('button', { name: 'Nhập công văn lãi suất' }));
    expect(await screen.findByText(/phải nạp bằng migration/)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Ghi bản nháp' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
