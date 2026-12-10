// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import * as XLSX from 'xlsx';
import type { DisbursementReport } from '../../../types/disbursementReport';
import { useDisbursementReport } from '../../../hooks/useDisbursementReport';
import { DisbursementReportWorkspace } from '../DisbursementReportWorkspace';

const ME = 'u-me';
const api = vi.hoisted(() => ({
  fetchDisbursementReportsAPI: vi.fn(),
  saveDisbursementReportAPI: vi.fn(),
  deleteDisbursementReportAPI: vi.fn(),
  fetchCustomerNamesByCifAPI: vi.fn(),
}));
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

describe('DisbursementReportWorkspace', () => {
  it('nạp file: lưu kỳ T11, danh sách có TỔNG CỘNG, lọc giải ngân, tổng hợp theo cán bộ', async () => {
    render(<Harness />);
    expect(await screen.findByText(/Chưa có báo cáo thu nợ giải ngân/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Chọn file thu nợ giải ngân'), { target: { files: [file('bat ky ten gi.xlsx')] } });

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
    expect(within(byOfficer).getByText('CB1')).toBeTruthy();
    expect(within(byOfficer).getByText('NGUYỄN VĂN A')).toBeTruthy();
    expect(within(byOfficer).getByText('(Chưa gán)')).toBeTruthy();
  });

  it('ô chọn cán bộ lọc danh sách; bấm dòng ở Tổng hợp mở danh sách của cán bộ đó', async () => {
    render(<Harness />);
    await screen.findByText(/Chưa có báo cáo/);
    fireEvent.change(screen.getByLabelText('Chọn file thu nợ giải ngân'), { target: { files: [file('t11.xlsx')] } });
    const table = await screen.findByRole('table', { name: 'Thu nợ giải ngân T11/2026' });

    const select = screen.getByRole('combobox', { name: 'Cán bộ quản lý' }) as HTMLSelectElement;
    expect([...select.options].map(o => o.text)).toEqual(['Tất cả cán bộ', 'NGUYỄN VĂN A (CB1)', '(Chưa gán)']);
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

  it('Tổng hợp: chọn cán bộ thì 4 thẻ hiện số của cán bộ đó, dùng chung lựa chọn với danh sách', async () => {
    render(<Harness />);
    await screen.findByText(/Chưa có báo cáo/);
    fireEvent.change(screen.getByLabelText('Chọn file thu nợ giải ngân'), { target: { files: [file('t11.xlsx')] } });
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
    expect(card('Dư nợ cuối kỳ')).toContain('150');

    fireEvent.click(screen.getByRole('tab', { name: /Danh sách/ }));
    expect((screen.getByRole('combobox', { name: 'Cán bộ quản lý' }) as HTMLSelectElement).value).toBe('CB1');
  });

  it('file không có khoản giải ngân thì báo lỗi, không lưu', async () => {
    render(<Harness />);
    await screen.findByText(/Chưa có báo cáo/);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([HEADER, ['003', 'CUONG', 1000, 0, 100, 900, 46108, 46400, 0, '', '']]), 'S');
    const f = new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer], 'khong-gn.xlsx');
    fireEvent.change(screen.getByLabelText('Chọn file thu nợ giải ngân'), { target: { files: [f] } });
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

    render(<Harness />);
    const loadedTable = await screen.findByRole('table', { name: 'Thu nợ giải ngân T10/2026' });
    expect(within(loadedTable).getByText('Nguyễn Văn An')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Chọn file thu nợ giải ngân'), { target: { files: [file('t11.xlsx')] } });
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
