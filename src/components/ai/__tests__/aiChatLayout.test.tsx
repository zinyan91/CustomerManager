// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';

const reportMocks = vi.hoisted(() => ({ split: vi.fn(), save: vi.fn(), canEdit: vi.fn(), loanStamp: vi.fn(), saveLoan: vi.fn() }));
vi.mock('../../../lib/reports/splitChatReportFiles', () => ({ splitChatReportFiles: reportMocks.split }));
const kpiMocks = vi.hoisted(() => ({ fetchTeams: vi.fn(), save: vi.fn(), fetch: vi.fn() }));
vi.mock('../../../lib/api/teamApi', () => ({ fetchTeams: kpiMocks.fetchTeams }));
vi.mock('../../../lib/api/kpiReconciliationApi', () => ({
  fetchReconciliations: kpiMocks.fetch, saveReconciliations: kpiMocks.save,
}));
vi.mock('../../../context/ModulesContext', () => ({
  useOptionalModules: () => ({ ready: true, allowed: ['tools'] }),
}));
vi.mock('../../../lib/api/disbursementReportApi', () => ({ saveDisbursementReportAPI: reportMocks.save }));
vi.mock('../../../lib/api/loanTrackingApi', () => ({
  fetchLoanTrackingUploadStamp: reportMocks.loanStamp,
  saveLoanTrackingReport: reportMocks.saveLoan,
}));
vi.mock('../../../lib/api/customerNameApi', () => ({ fetchCustomerNamesByCifAPI: async () => new Map() }));

vi.mock('../../../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'user-test' }, can: reportMocks.canEdit }) }));

vi.mock('../../../hooks/useAiAssistant', () => ({
  useAiAssistant: () => ({
    threads: [], activeThreadId: null, messages: [], isStreaming: false, streamingText: '', statusText: '', attachedDoc: null,
    model: 'gemini-test', error: null, setModel: vi.fn(), setAttachedDoc: vi.fn(), sendMessage: vi.fn(),
    stopStreaming: vi.fn(), clearMessages: vi.fn(), createNewThread: vi.fn(), selectThread: vi.fn(),
    deleteThread: vi.fn(), askAboutDocument: vi.fn(),
  }),
}));

import { ReportsAiStudio } from '../../reports/ReportsAiStudio';
import { AiChatDialog } from '../AiChatDialog';
import { AiMarkdownMessage } from '../AiMarkdownMessage';

it('chỉ mở nguồn công khai đã xác định trong tab riêng', () => {
  const { container } = render(<AiMarkdownMessage content={'[1] [VnExpress · Tin](https://vnexpress.net/abc)\n[2] [Giả](https://vnexpress.net.example/abc)'} />);
  expect(container.querySelectorAll('a')).toHaveLength(1);
  expect(container.querySelector('a')?.rel).toContain('noreferrer');
});

it('vẽ tỷ lệ hoàn thành và phân biệt biến động âm dương', () => {
  const md = '| Chỉ tiêu | Hoàn thành |\n| --- | --- |\n| Dư nợ | 55,26% |\n\n| Chỉ tiêu | Tháng trước (30/11/2026) |\n| --- | --- |\n| A | -2,000 |\n| B | 3,000 |';
  const { container } = render(<AiMarkdownMessage content={md} />);
  expect(container.querySelector('figure')?.textContent).toContain('55,26%');
  expect(container.querySelector('[data-change=decrease]')?.textContent).toBe('-2,000');
  expect(container.querySelector('[data-change=increase]')?.textContent).toBe('3,000');
});

beforeEach(() => {
  localStorage.clear();
  reportMocks.canEdit.mockReset().mockReturnValue(false);
  reportMocks.loanStamp.mockReset();
  reportMocks.saveLoan.mockReset().mockResolvedValue(undefined);
  Object.defineProperty(window, 'innerWidth', { value: 1600, configurable: true });
});
afterEach(cleanup);

const aside = () => screen.getByRole('complementary', { name: /Trợ lý Felix/ });
const handle = () => screen.getByRole('separator', { name: /độ rộng khung chat/ });

describe('Nạp KPI trong Felix', () => {
  const report = { month: '2026-11', data: [['An']] };
  function attach() {
    reportMocks.split.mockResolvedValue({ kpi: [report], kqkd: [], disbursements: [] });
    render(<AiChatDialog isOpen onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText('Tải văn bản, ảnh hoặc biểu mẫu lên'), {
      target: { files: [new File(['mẫu'], 'KPI 30112026.xlsm')] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Tổng hợp báo cáo' }));
  }
  it('kiểm tra quyền trước khi đọc team', async () => {
    kpiMocks.fetchTeams.mockClear();
    attach();
    await screen.findByText('Bạn không có quyền nạp báo cáo KPI.');
    expect(kpiMocks.fetchTeams).not.toHaveBeenCalled();
  });
  it('xem trước số nhân sự và hỏi trước khi nạp lại', async () => {
    reportMocks.canEdit.mockImplementation(capability => capability === 'report.editAll');
    kpiMocks.fetchTeams.mockResolvedValue([{ Id: 't', Name: 'Team', IsActive: true }]);
    kpiMocks.fetch.mockResolvedValue([report]);
    attach();
    await screen.findByText('11/2026 · 1 nhân sự');
    fireEvent.click(screen.getByRole('button', { name: 'Nạp lại báo cáo' }));
    expect(kpiMocks.save).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'Nạp lại' }));
    await screen.findByText('Đã lưu vào Team & KPI.');
    expect(kpiMocks.save).toHaveBeenCalledWith('t', [report]);
  });
});

describe('Nạp báo cáo khoản vay trong Felix', () => {
  const row = { account: '00012', unitCode: '001', customerCode: '123', customerName: 'Khách hàng' };

  function sendLoanFile() {
    reportMocks.split.mockResolvedValue({
      kqkd: [], disbursements: [], loanTracking: { filenames: ['khoan-vay.xlsx'], rows: [row] },
    });
    fireEvent.change(screen.getByLabelText('Tải văn bản, ảnh hoặc biểu mẫu lên'), {
      target: { files: [new File(['mẫu'], 'khoan-vay.xlsx')] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Tổng hợp báo cáo' }));
  }

  it('xác nhận trước khi thay báo cáo đã nạp trong ngày', async () => {
    reportMocks.canEdit.mockImplementation(capability => capability === 'report.editAll');
    const previousUpload = '2026-12-10T03:10:00.000Z';
    reportMocks.loanStamp.mockResolvedValue(previousUpload);
    render(<AiChatDialog isOpen onClose={() => {}} />);
    sendLoanFile();
    fireEvent.click(await screen.findByRole('button', { name: 'Nạp lại báo cáo' }));
    expect(reportMocks.saveLoan).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'Nạp lại' }));
    await screen.findByText('Đã lưu vào báo cáo.');
    expect(reportMocks.saveLoan).toHaveBeenCalledWith(expect.any(String), 'khoan-vay.xlsx', [row], previousUpload);
  });

  it('chặn đọc metadata và lưu khi tài khoản thiếu quyền', async () => {
    render(<AiChatDialog isOpen onClose={() => {}} />);
    sendLoanFile();
    expect(await screen.findByText('Bạn không có quyền nạp báo cáo khoản vay.')).toBeTruthy();
    expect(reportMocks.loanStamp).not.toHaveBeenCalled();
  });
});

describe('Đoạn chat mới', () => {
  const oldReport = { period: '2026-12-09', fileName: 'ln003.csv', rows: [] };

  function attachCsv() {
    fireEvent.change(screen.getByLabelText('Tải văn bản, ảnh hoặc biểu mẫu lên'), {
      target: { files: [new File(['mẫu'], 'ln003.csv')] },
    });
  }

  it('bỏ bộ chọn model, xóa tệp ở ô soạn và bản xem trước chưa lưu', async () => {
    reportMocks.split.mockResolvedValue({ kqkd: [], disbursements: [oldReport] });
    render(<AiChatDialog isOpen onClose={() => {}} />);
    expect(screen.queryByTitle('Chọn mô hình AI')).toBeNull();
    attachCsv();
    fireEvent.click(screen.getByRole('button', { name: 'Tổng hợp báo cáo' }));
    await screen.findByRole('region', { name: 'Xem trước Thu nợ – Giải ngân' });
    attachCsv();
    expect(screen.getByRole('button', { name: 'Tổng hợp báo cáo' })).toBeTruthy();

    fireEvent.click(screen.getByTitle('Tạo cuộc trò chuyện mới'));

    expect(screen.queryByRole('region', { name: 'Xem trước Thu nợ – Giải ngân' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Tổng hợp báo cáo' })).toBeNull();
    expect(reportMocks.save).not.toHaveBeenCalled();
  });

  it('bỏ kết quả đọc tệp trả về sau khi mở đoạn chat mới', async () => {
    let finishParsing!: (result: { kqkd: File[]; disbursements: typeof oldReport[] }) => void;
    const parsing = new Promise<{ kqkd: File[]; disbursements: typeof oldReport[] }>(resolve => {
      finishParsing = resolve;
    });
    reportMocks.split.mockClear().mockReturnValueOnce(parsing);
    render(<AiChatDialog isOpen onClose={() => {}} />);
    attachCsv();
    fireEvent.click(screen.getByRole('button', { name: 'Tổng hợp báo cáo' }));
    await waitFor(() => expect(reportMocks.split).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByTitle('Tạo cuộc trò chuyện mới'));
    await act(async () => finishParsing({ kqkd: [], disbursements: [oldReport] }));

    expect(screen.queryByRole('region', { name: 'Xem trước Thu nợ – Giải ngân' })).toBeNull();
  });
});

describe('Khung chat AI - đổi độ rộng', () => {
  it('mở với độ rộng mặc định và có thanh kéo ở mép', () => {
    render(<AiChatDialog isOpen onClose={() => {}} mode="sidebar" />);
    expect(aside().style.width).toBe('480px');
    expect(handle().getAttribute('aria-valuenow')).toBe('480');
  });

  it('kéo thanh sang trái làm khung rộng ra và nhớ cho lần mở sau', () => {
    const first = render(<AiChatDialog isOpen onClose={() => {}} mode="sidebar" />);
    fireEvent.pointerDown(handle(), { clientX: 1100, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientX: 800, pointerId: 1 });
    fireEvent.pointerUp(handle(), { pointerId: 1 });
    expect(aside().style.width).toBe('780px');

    first.unmount();
    render(<AiChatDialog isOpen onClose={() => {}} mode="sidebar" />);
    expect(aside().style.width).toBe('780px');
  });

  it('nhấp đúp thanh kéo trả về độ rộng mặc định', () => {
    localStorage.setItem('cm_ai_chat_width', '900');
    render(<AiChatDialog isOpen onClose={() => {}} mode="sidebar" />);
    expect(aside().style.width).toBe('900px');
    fireEvent.doubleClick(handle());
    expect(aside().style.width).toBe('480px');
  });

  it('nút Phóng to đưa tới 800px, bấm lại thì về mặc định', () => {
    render(<AiChatDialog isOpen onClose={() => {}} mode="sidebar" />);
    fireEvent.click(screen.getByTitle('Phóng to'));
    expect(aside().style.width).toBe('800px');
    fireEvent.click(screen.getByTitle('Thu nhỏ'));
    expect(aside().style.width).toBe('480px');
  });

  it('chế độ drawer cũng dùng cùng độ rộng và thanh kéo', () => {
    localStorage.setItem('cm_ai_chat_width', '640');
    const { container } = render(<AiChatDialog isOpen onClose={() => {}} mode="drawer" />);
    expect((container.querySelector('.pointer-events-auto') as HTMLElement).style.width).toBe('640px');
    expect(handle()).toBeTruthy();
  });
});

describe('Bảng markdown trong chat', () => {
  it('chữ **đậm** trong ô bảng được hiển thị đậm, không lộ dấu **', () => {
    const md = '| Quy mô | Lãi suất |\n| --- | --- |\n| **Quy mô KH < 200 triệu** | 9.00%/năm |';
    const { container } = render(<AiMarkdownMessage content={md} />);
    expect(container.textContent).not.toContain('**');
    expect(container.querySelector('td strong')?.textContent).toBe('Quy mô KH < 200 triệu');
  });
});

it('mở AI Studio toàn trang và chuyển dạng trả lời', () => {
  render(<ReportsAiStudio />);
  expect(screen.getByRole('heading', { name: 'AI Studio' })).toBeTruthy();
  expect(screen.queryByTitle('Đóng cửa sổ')).toBeNull();
  expect(screen.getByText(/XLOOKUP/)).toBeTruthy();
  for (const name of ['Báo cáo chi tiết', 'Tóm tắt', 'Bảng danh sách', 'Tự động']) {
    const button = screen.getByRole('button', { name });
    fireEvent.click(button);
    expect(button.getAttribute('aria-pressed')).toBe('true');
  }
});

it('giữ đúng vị trí cột trong bảng danh sách khi thiếu dữ liệu', () => {
  render(<AiMarkdownMessage content={'| Tên | Mã | Dư nợ |\n| --- | --- | ---: |\n| A | | 120 |'} />);
  expect(screen.getAllByRole('cell').map(c => c.textContent)).toEqual(['A', '', '120']);
});
