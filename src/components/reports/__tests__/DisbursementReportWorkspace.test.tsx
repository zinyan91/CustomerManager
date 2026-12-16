// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import * as XLSX from 'xlsx';
import type { DisbursementReport } from '../../../types/disbursementReport';
import { useDisbursementReport } from '../../../hooks/useDisbursementReport';
import { useAiDisbursementImport } from '../../../hooks/useAiDisbursementImport';
import { DisbursementReportWorkspace } from '../DisbursementReportWorkspace';
import { AiComposer } from '../../ai/AiComposer';
import { AiDisbursementImportCard } from '../../ai/AiDisbursementImportCard';
import { notifyReportSaved } from '../../../lib/reports/reportRefresh';
import { splitChatReportFiles } from '../../../lib/reports/splitChatReportFiles';

const ME = 'u-me';
const api = vi.hoisted(() => ({
  fetchDisbursementReportsAPI: vi.fn(),
  saveDisbursementReportAPI: vi.fn(),
  deleteDisbursementReportAPI: vi.fn(),
  fetchCustomerNamesByCifAPI: vi.fn(),
  download: vi.fn(),
  print: vi.fn(() => true),
}));
vi.mock('../../../lib/xlsExport', () => ({ downloadBytes: api.download }));
vi.mock('../../../lib/printHtmlDoc', () => ({ printHtmlDoc: api.print }));
vi.mock('../../../lib/api/disbursementReportApi', () => ({
  fetchDisbursementReportsAPI: api.fetchDisbursementReportsAPI,
  saveDisbursementReportAPI: api.saveDisbursementReportAPI,
  deleteDisbursementReportAPI: api.deleteDisbursementReportAPI,
}));
vi.mock('../../../lib/api/customerNameApi', () => ({
  fetchCustomerNamesByCifAPI: api.fetchCustomerNamesByCifAPI,
}));
vi.mock('../../../lib/api/loanOfficerApi', () => ({ fetchLoanOfficersAPI: async () => ({ CB1: 'NGUYỄN VĂN A' }) }));
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u-me' }, isAdmin: false }) }));

beforeEach(() => {
  api.fetchDisbursementReportsAPI.mockReset().mockResolvedValue([]);
  api.saveDisbursementReportAPI.mockReset().mockImplementation(async (r: DisbursementReport) => ({ ...r, uploadedAt: '2026-12-02T07:00:00Z', uploadedBy: ME }));
  api.deleteDisbursementReportAPI.mockReset().mockResolvedValue(undefined);
  api.fetchCustomerNamesByCifAPI.mockReset().mockResolvedValue(new Map());
  api.download.mockClear();
  api.print.mockClear();
});
afterEach(cleanup);

const HEADER = ['Mã khách hàng', 'Tên khách hàng', 'DUDAU', 'CREDIT', 'DEBIT', 'DUCUOI', 'Ngày mở', 'Ngày đáo hạn', 'Hạn mức', 'TDCN_TDDN', 'MANV_QLTK'];

function file(name: string): File {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
    HEADER,
    ['001', 'AN', 0, 150, 0, 150, 46337, 46500, 0, 'TDCN', 'CB1'],
    ['002', 'BINH', 200, 0, 200, 0, 46108, 46400, 0, 'TDCN', 'CB1'],
    ['003', 'CUONG', 1000, 0, 100, 900, 46108, 46400, 0, 'TDCN', ''],
  ]), 'S');
  return new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer], name);
}

function Harness() {
  return <DisbursementReportWorkspace ctrl={useDisbursementReport()} />;
}

function WithFelix() {
  const state = useAiDisbursementImport(ME);
  return <>
    <Harness />
    <AiComposer onSend={vi.fn()} onStop={vi.fn()} isStreaming={false} attachedDoc={null}
      onRemoveAttachedDoc={vi.fn()} onImportReports={async files => {
        const { disbursements } = await splitChatReportFiles(files);
        state.prepare(disbursements);
      }} />
    {state.reports.map(report => <AiDisbursementImportCard key={report.period} report={report} state={state} />)}
  </>;
}

function attach(file: File) {
  fireEvent.change(screen.getByLabelText('Tải văn bản, ảnh hoặc biểu mẫu lên'), { target: { files: [file] } });
  fireEvent.click(screen.getByRole('button', { name: 'Tổng hợp báo cáo' }));
}

async function saveThroughFelix(name: string) {
  api.saveDisbursementReportAPI.mockImplementation(async (report: DisbursementReport) => {
    const stored = { ...report, uploadedAt: '2026-12-02T07:00:00Z', uploadedBy: ME };
    api.fetchDisbursementReportsAPI.mockResolvedValue([stored]);
    return stored;
  });
  attach(file(name));
  fireEvent.click(await screen.findByRole('button', { name: 'Lưu vào báo cáo' }));
  await screen.findByText('Đã lưu vào báo cáo.');
}

describe('DisbursementReportWorkspace', () => {
  it('tải lại và chọn kỳ vừa được lưu từ Felix', async () => {
    render(<Harness />);
    await screen.findByText(/Chưa có báo cáo thu nợ giải ngân/);
    api.fetchDisbursementReportsAPI.mockResolvedValue([{ period: '2026-12-31', fileName: 'ln003.csv', rows: [], uploadedBy: ME }]);
    notifyReportSaved({ kind: 'disbursement', period: '2026-12-31' });
    await screen.findByRole('option', { name: 'T12/2026' });
    expect(api.fetchDisbursementReportsAPI).toHaveBeenCalledTimes(2);
  });
  it('nạp file: lưu kỳ T11, danh sách có TỔNG CỘNG, lọc giải ngân, tổng hợp theo cán bộ', async () => {
    render(<WithFelix />);
    expect(await screen.findByText(/Chưa có báo cáo thu nợ giải ngân/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Nạp CSV/Excel' })).toBeNull();
    await saveThroughFelix('bat ky ten gi.xlsx');
    const card = within(screen.getByRole('region', { name: 'Xem trước Thu nợ – Giải ngân' }));
    fireEvent.click(card.getByRole('button', { name: 'Xuất Excel' }));
    const book = XLSX.read(api.download.mock.calls[0][0]);
    expect(book.SheetNames).toEqual(['Thu no giai ngan T11-2026', 'Theo can bo T11-2026']);
    expect(XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { header: 1 }).flat()).toContain('001');
    fireEvent.click(card.getByRole('button', { name: 'Xuất PDF' }));
    expect(api.print).toHaveBeenCalledWith(expect.stringContaining('TỔNG CỘNG'), 'Thu_no_giai_ngan_2026-11-30');

    const table = await screen.findByRole('table', { name: 'Thu nợ giải ngân T11/2026' });
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(5);
    expect(rows[4].textContent).toMatch(/TỔNG CỘNG\s*1.200\s*150\s*300\s*1.050/);
    expect(api.saveDisbursementReportAPI.mock.calls[0][0]).toMatchObject({ period: '2026-11-30', fileName: 'bat ky ten gi.xlsx' });

    fireEvent.click(screen.getByRole('button', { name: 'Tất toán' }));
    await waitFor(() => expect(within(table).getAllByRole('row')).toHaveLength(3));
    expect(within(table).getByText('BINH')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Tổng hợp' }));
    const byOfficer = screen.getByRole('table', { name: 'Thu nợ giải ngân T11/2026 theo cán bộ quản lý' });
    expect(within(byOfficer).queryByText('CB1')).toBeNull();
    expect(within(byOfficer).getByText('NGUYỄN VĂN A')).toBeTruthy();
    expect(within(byOfficer).getByText('(Chưa gán)')).toBeTruthy();
  });

  it('ô chọn cán bộ lọc danh sách; bấm dòng ở Tổng hợp mở danh sách của cán bộ đó', async () => {
    render(<WithFelix />);
    await screen.findByText(/Chưa có báo cáo/);
    await saveThroughFelix('t11.xlsx');
    const table = await screen.findByRole('table', { name: 'Thu nợ giải ngân T11/2026' });

    const select = screen.getByRole('combobox', { name: 'Cán bộ quản lý' }) as HTMLSelectElement;
    expect([...select.options].map(o => o.text)).toEqual(['Tất cả cán bộ', 'NGUYỄN VĂN A', '(Chưa gán)']);
    fireEvent.change(select, { target: { value: 'CB1' } });
    await waitFor(() => expect(within(table).getAllByRole('row')).toHaveLength(4));
    expect(within(table).queryByText('CUONG')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Tổng hợp' }));
    fireEvent.click(screen.getByRole('row', { name: 'Xem khoản vay của (Chưa gán)' }));
    const list = await screen.findByRole('table', { name: 'Thu nợ giải ngân T11/2026' });
    expect(within(list).getAllByRole('row')).toHaveLength(3);
    expect(within(list).getByText('CUONG')).toBeTruthy();
    expect((screen.getByRole('combobox', { name: 'Cán bộ quản lý' }) as HTMLSelectElement).value).toBe('(Chưa gán)');
  });

  it('Tổng hợp: thẻ Tất toán tách riêng và mở đúng danh sách theo cán bộ', async () => {
    render(<WithFelix />);
    await screen.findByText(/Chưa có báo cáo/);
    await saveThroughFelix('t11.xlsx');
    await screen.findByRole('table', { name: 'Thu nợ giải ngân T11/2026' });
    fireEvent.click(screen.getByRole('tab', { name: 'Tổng hợp' }));

    const panel = screen.getByRole('tabpanel', { name: 'Tổng hợp thu nợ giải ngân' });
    const cards = within(panel).getByRole('group', { name: 'Số liệu tổng hợp' });
    const card = (label: string) => within(cards).getByText(label).parentElement?.parentElement?.textContent;
    expect(card('Dư nợ đầu kỳ')).toContain('1.200');
    expect(card('Dư nợ cuối kỳ')).toContain('1.050');

    fireEvent.change(within(panel).getByRole('combobox', { name: 'Cán bộ quản lý' }), { target: { value: 'CB1' } });
    expect(card('Dư nợ đầu kỳ')).toContain('200');
    expect(card('Giải ngân')).toContain('150');
    expect(card('Thu nợ')).toContain('200');
    expect(card('Tất toán')).toContain('1 khoản');
    expect(card('Dư nợ cuối kỳ')).toContain('150');

    fireEvent.click(within(cards).getByText('Tất toán'));
    expect((screen.getByRole('combobox', { name: 'Cán bộ quản lý' }) as HTMLSelectElement).value).toBe('CB1');
    const table = screen.getByRole('table', { name: 'Thu nợ giải ngân T11/2026' });
    expect(within(table).getByText('BINH')).toBeTruthy();
    expect(within(table).queryByText('AN')).toBeNull();
  });

  it('file không có khoản giải ngân thì báo lỗi, không lưu', async () => {
    render(<WithFelix />);
    await screen.findByText(/Chưa có báo cáo/);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([HEADER, ['003', 'CUONG', 1000, 0, 100, 900, 46108, 46400, 0, '', '']]), 'S');
    const f = new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer], 'khong-gn.xlsx');
    attach(f);
    expect((await screen.findByRole('alert')).textContent).toContain('khong-gn.xlsx');
    expect(api.saveDisbursementReportAPI).not.toHaveBeenCalled();
  });

  it('nạp file và mở kỳ đã lưu đều lấy tên tiếng Việt có dấu theo CIF từ danh sách KH', async () => {
    api.fetchCustomerNamesByCifAPI.mockResolvedValue(new Map([['1', 'Nguyễn Văn An']]));
    api.fetchDisbursementReportsAPI.mockResolvedValue([
      {
        period: '2026-10-31',
        fileName: 't10.xlsx',
        uploadedAt: '2026-11-01T00:00:00Z',
        uploadedBy: ME,
        rows: [
          {
            customerCode: '001', customerName: 'AN', openingBalance: 100, disbursed: 50, collected: 0, closingBalance: 150,
            openDate: '2026-10-10', dueDate: '2027-10-10', limit: 0, loanType: 'TDCN', officerCode: 'CB1',
          },
        ],
      },
    ]);

    render(<WithFelix />);
    const loadedTable = await screen.findByRole('table', { name: 'Thu nợ giải ngân T10/2026' });
    expect(within(loadedTable).getByText('Nguyễn Văn An')).toBeTruthy();

    await saveThroughFelix('t11.xlsx');
    const nextTable = await screen.findByRole('table', { name: 'Thu nợ giải ngân T11/2026' });
    expect(within(nextTable).getByText('Nguyễn Văn An')).toBeTruthy();
    expect(within(nextTable).getByText('BINH')).toBeTruthy();
    expect((api.saveDisbursementReportAPI.mock.calls[0][0] as DisbursementReport).rows.map(r => r.customerName)).toEqual([
      'Nguyễn Văn An',
      'BINH',
      'CUONG',
    ]);
  });
});
