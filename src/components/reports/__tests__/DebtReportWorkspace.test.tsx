// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import * as XLSX from 'xlsx';
import type { DebtReport } from '../../../types/debtReport';
import { useDebtReport } from '../../../hooks/useDebtReport';
import { DebtTableView } from '../DebtTableView';
import { buildGroupedDebtTable, listGroupedDebt } from '../../../lib/debtReport/groupedDebt';
import { indexDebtAssets } from '../../../lib/debtReport/debtAssets';
import { DebtReportWorkspace } from '../DebtReportWorkspace';

const ME = 'u-me';
const api = vi.hoisted(() => ({
  fetchDebtReportsAPI: vi.fn(),
  saveDebtReportAPI: vi.fn(),
  deleteDebtReportAPI: vi.fn(),
  fetchCustomerNamesByCifAPI: vi.fn(),
}));
vi.mock('../../../lib/api/debtReportApi', () => ({
  fetchDebtReportsAPI: api.fetchDebtReportsAPI,
  saveDebtReportAPI: api.saveDebtReportAPI,
  deleteDebtReportAPI: api.deleteDebtReportAPI,
}));
vi.mock('../../../lib/api/customerNameApi', () => ({
  fetchCustomerNamesByCifAPI: api.fetchCustomerNamesByCifAPI,
}));
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u-me' }, isAdmin: false }) }));

beforeEach(() => {
  api.fetchDebtReportsAPI.mockReset().mockResolvedValue([]);
  api.saveDebtReportAPI.mockReset().mockImplementation(async (r: DebtReport) => ({ ...r, uploadedAt: '2026-12-02T07:00:00Z', uploadedBy: ME }));
  api.deleteDebtReportAPI.mockReset().mockResolvedValue(undefined);
  api.fetchCustomerNamesByCifAPI.mockReset().mockResolvedValue(new Map());
});

const HEADER = [
  'MA KH', 'TÊN KH', 'NHÓM NỢ TỰ PHÂN LOẠI', 'CIC ', 'NHÓM NỢ THAM CHIẾU CIC ', 'KH CC COVID', ' DU NO CHO VAY', 'DU NO THE',
  'TONG DU NO NOI BANG', 'TỔNG TLDP CỤ THỂ PHẢI TRÍCH THÁNG NÀY', 'TỔNG TLDP ĐÃ TRÍCH THÁNG TRƯỚC', '(HOÀN)/ BỔ SUNG',
  'TÊN TCTD CÓ NHÓM NỢ CAO HƠN', 'DP CHUNG PHẢI TRÍCH THÁNG NÀY', 'KỲ TỰ PHÂN LOẠI NỢ', 'KỲ CIC',
];

function file(name: string, serial: number, rows: [string, string, number, number][]): File {
  const wb = XLSX.utils.book_new();
  const body = rows.map(([code, kh, group, debt]) => [code, kh, String(group), '0', String(group), 'KO', debt, '', debt, 0, 0, 0, '', 0, serial, serial]);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([HEADER, ...body]), 'S');
  const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new File([bytes], name);
}

function Harness() {
  return <DebtReportWorkspace ctrl={useDebtReport()} />;
}

afterEach(cleanup);

describe('DebtReportWorkspace', () => {
  it('nạp hai kỳ: hiện danh sách kỳ mới, TỔNG CỘNG ở hàng cuối, và khách hàng chuyển nhóm', async () => {
    render(<Harness />);
    expect(await screen.findByText(/Chưa có báo cáo nợ/)).toBeTruthy();

    const input = screen.getByLabelText('Chọn file báo cáo nợ');
    fireEvent.change(input, {
      target: {
        files: [
          file('T10.xlsx', 46326, [['001', 'AN', 1, 100], ['002', 'BINH', 2, 200]]),
          file('T11.xlsx', 46356, [['001', 'AN', 2, 100], ['002', 'BINH', 2, 150]]),
        ],
      },
    });

    const table = await screen.findByRole('table', { name: 'Báo cáo nợ T11/2026' });
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(4);
    expect(rows[rows.length - 1].textContent).toContain('TỔNG CỘNG');
    expect(rows[rows.length - 1].textContent).toContain('250');

    fireEvent.click(screen.getByRole('tab', { name: 'Chuyển nhóm nợ' }));
    const moved = await screen.findByRole('table', { name: 'Khách hàng chuyển nhóm nợ' });
    await waitFor(() => expect(within(moved).getByText('AN')).toBeTruthy());
    expect(within(moved).queryByText('BINH')).toBeNull();
    expect(within(moved).queryByText('Diễn biến')).toBeNull();
    expect(api.saveDebtReportAPI).toHaveBeenCalledTimes(2);
    expect(api.saveDebtReportAPI.mock.calls.map(c => (c[0] as DebtReport).period)).toEqual(['2026-10-31', '2026-11-30']);
  });

  const stored = (period: string, uploadedBy: string, debt: number) => ({
    period, fileName: `${period}.xlsx`, uploadedAt: '2026-12-01T00:00:00Z', uploadedBy,
    rows: [{ customerCode: '001', customerName: 'AN', selfGroup: 1, cicGroup: 1, totalDebt: debt,
      provisionThisMonth: 0, provisionLastMonth: 0, provisionDelta: 0, higherGroupLender: '', period }],
  });

  it('mở tab thì tải các kỳ đã lưu, chọn kỳ mới nhất và so với kỳ trước', async () => {
    api.fetchDebtReportsAPI.mockResolvedValue([stored('2026-10-31', 'u-khac', 100), stored('2026-11-30', ME, 90)]);
    render(<Harness />);
    expect(await screen.findByRole('table', { name: 'Báo cáo nợ T11/2026' })).toBeTruthy();
    expect((screen.getByLabelText('So với kỳ') as HTMLSelectElement).value).toBe('2026-10-31');
  });

  it('chỉ hiện nút xóa kỳ do mình nạp và không hiện thanh danh sách file kỳ đã nạp; xóa phải xác nhận rồi mới gọi máy chủ', async () => {
    api.fetchDebtReportsAPI.mockResolvedValue([stored('2026-10-31', 'u-khac', 100), stored('2026-11-30', ME, 90)]);
    render(<Harness />);
    await screen.findByRole('table', { name: 'Báo cáo nợ T11/2026' });
    expect(screen.queryByRole('list', { name: 'Các kỳ đã nạp' })).toBeNull();
    expect(screen.queryByText('2026-11-30.xlsx')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Bỏ kỳ T10/2026' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ kỳ T11/2026' }));
    expect(api.deleteDebtReportAPI).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'Xóa' }));
    await waitFor(() => expect(api.deleteDebtReportAPI).toHaveBeenCalledWith('2026-11-30'));
    expect(await screen.findByRole('table', { name: 'Báo cáo nợ T10/2026' })).toBeTruthy();
  });

  it('tab Nợ nhóm 2–5: tổng hợp theo nhóm, tách hiện hữu / mới vào nhóm, lọc KH bị CIC kéo nhóm', async () => {
    const r = (period: string, code: string, self: number, cic: number, debt: number) => ({
      customerCode: code, customerName: `KH${code}`, selfGroup: self, cicGroup: cic, totalDebt: debt,
      provisionThisMonth: 1, provisionLastMonth: 0, provisionDelta: 1, higherGroupLender: cic > self ? '830-HC' : '', period,
    });
    const rep = (period: string, rows: ReturnType<typeof r>[]) => ({ period, fileName: 'f.xlsx', uploadedAt: '', uploadedBy: ME, rows });
    api.fetchDebtReportsAPI.mockResolvedValue([
      rep('2026-10-31', [r('2026-10-31', '1', 2, 2, 100), r('2026-10-31', '2', 1, 1, 50)]),
      rep('2026-11-30', [r('2026-11-30', '1', 3, 3, 100), r('2026-11-30', '2', 1, 2, 50), r('2026-11-30', '3', 1, 1, 70)]),
    ]);
    render(<Harness />);
    fireEvent.click(await screen.findByRole('tab', { name: /Nợ nhóm 2–5/ }));
    expect(screen.getByRole('group', { name: 'Tỷ lệ nợ theo nhóm' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Tất cả 2/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Xem tổng hợp|Thu gọn tổng hợp/ })).toBeNull();
    for (const name of ['Tên tài sản', 'Giá trị', 'LTV']) expect(screen.getByRole('columnheader', { name })).toBeTruthy();
    for (const name of [/Tổng hợp nợ nhóm/, /Khách hàng nợ nhóm 2–5/]) {
      expect(screen.getByRole('region', { name }).classList.contains('report-table-fit')).toBe(false);
    }
    const summary = screen.getByRole('table', { name: 'Tổng hợp nợ nhóm T11/2026' });
    expect(within(summary).getAllByRole('row').map(x => x.textContent)).toEqual([
      expect.stringContaining('Hiện hữu'),
      expect.stringMatching(/^Nhóm 2s*10150/),
      expect.stringMatching(/^Nhóm 3s*110100/),
      expect.stringMatching(/^TỔNG CỘNGs*211150/),
    ]);
    fireEvent.click(screen.getByRole('button', { name: /Theo CIC 1/ }));
    const detail = screen.getByRole('table', { name: 'Khách hàng nợ nhóm 2–5 T11/2026' });
    expect(within(detail).getByText('KH2')).toBeTruthy();
    expect(within(detail).queryByText('KH1')).toBeNull();
    expect(within(detail).getByText('Mới vào nhóm')).toBeTruthy();
    const lender = within(detail).getAllByText('830-HC')[0];
    expect(lender.className).toContain('text-neg');
    expect(lender.closest('td')?.className).toContain('bg-neg-soft');

    fireEvent.click(screen.getByRole('tab', { name: 'Chuyển nhóm nợ' }));
    const worse = screen.getByRole('button', { name: 'Xấu hơn 2 khách hàng' });
    expect(screen.getByRole('button', { name: 'Đổi nhóm 2 khách hàng' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Khách hàng chuyển nhóm nợ' }).className).not.toContain('report-table-fit');
    const moved = screen.getByRole('table', { name: 'Khách hàng chuyển nhóm nợ' });
    expect(within(moved).getByText('KH1')).toBeTruthy();
    expect(within(moved).getByText('KH2')).toBeTruthy();
    expect(within(moved).getByText('Nhóm tự phân loại T11/2026')).toBeTruthy();
    expect(within(moved).getByText('Nhóm CIC T11/2026')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Theo CIC/ })).toBeNull();

    for (const name of ['Tên tài sản', 'Giá trị', 'LTV']) expect(within(moved).getByRole('columnheader', { name })).toBeTruthy();
    fireEvent.click(worse);
    expect(worse.getAttribute('aria-pressed')).toBe('true');
    expect(within(moved).getByText('KH1')).toBeTruthy();
    expect(within(moved).getByText('KH2')).toBeTruthy();
  });

  it('lưu lên máy chủ lỗi thì báo, không hiện kỳ đó như đã lưu', async () => {
    api.saveDebtReportAPI.mockRejectedValue(new Error('mất kết nối'));
    render(<Harness />);
    await screen.findByText(/Chưa có báo cáo nợ/);
    fireEvent.change(screen.getByLabelText('Chọn file báo cáo nợ'), { target: { files: [file('T11.xlsx', 46356, [['001', 'AN', 1, 1]])] } });
    expect((await screen.findByRole('alert')).textContent).toContain('mất kết nối');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('báo lỗi khi file không đúng khuôn', async () => {
    render(<Harness />);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['A'], [1]]), 'S');
    const bad = new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer], 'sai.xlsx');
    fireEvent.change(screen.getByLabelText('Chọn file báo cáo nợ'), { target: { files: [bad] } });
    expect((await screen.findByRole('alert')).textContent).toContain('sai.xlsx');
  });

  it('nạp file và mở kỳ đã lưu đều lấy tên tiếng Việt có dấu theo CIF từ danh sách KH', async () => {
    api.fetchCustomerNamesByCifAPI.mockResolvedValue(new Map([['1', 'Nguyễn Văn An']]));
    api.fetchDebtReportsAPI.mockResolvedValue([
      {
        period: '2026-10-31',
        fileName: 'T10.xlsx',
        uploadedAt: '2026-11-01T00:00:00Z',
        uploadedBy: ME,
        rows: [
          {
            customerCode: '001', customerName: 'NGUYEN VAN AN', selfGroup: 1, cicGroup: 1, totalDebt: 100,
            provisionThisMonth: 0, provisionLastMonth: 0, provisionDelta: 0, higherGroupLender: '', period: '2026-10-31',
          },
          {
            customerCode: '002', customerName: 'TRAN KHONG DAU', selfGroup: 2, cicGroup: 2, totalDebt: 200,
            provisionThisMonth: 0, provisionLastMonth: 0, provisionDelta: 0, higherGroupLender: '', period: '2026-10-31',
          },
        ],
      },
    ]);

    render(<Harness />);
    const loadedTable = await screen.findByRole('table', { name: 'Báo cáo nợ T10/2026' });
    expect(within(loadedTable).getByText('Nguyễn Văn An')).toBeTruthy();
    expect(within(loadedTable).getByText('TRAN KHONG DAU')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Chọn file báo cáo nợ'), {
      target: {
        files: [file('T11.xlsx', 46356, [['001', 'NGUYEN VAN AN', 2, 120], ['003', 'LE VAN CUONG', 1, 50]])],
      },
    });

    const nextTable = await screen.findByRole('table', { name: 'Báo cáo nợ T11/2026' });
    expect(within(nextTable).getByText('Nguyễn Văn An')).toBeTruthy();
    expect(within(nextTable).getByText('LE VAN CUONG')).toBeTruthy();
    expect((api.saveDebtReportAPI.mock.calls[0][0] as DebtReport).rows.map(r => r.customerName)).toEqual([
      'Nguyễn Văn An',
      'LE VAN CUONG',
    ]);

    fireEvent.click(screen.getByRole('tab', { name: 'Chuyển nhóm nợ' }));
    const moved = await screen.findByRole('table', { name: 'Khách hàng chuyển nhóm nợ' });
    expect(within(moved).getByText('Nguyễn Văn An')).toBeTruthy();
  });
});

it('chỉ tách ba cột tài sản khi có kỳ so sánh và nhiều khách hàng', () => {
  const report = { period: '2026-11-30', fileName: 'f.xlsx', rows: ['1', '2'].map(customerCode => ({
    customerCode, customerName: 'KH' + customerCode, selfGroup: 2, cicGroup: 2, totalDebt: 100,
    provisionThisMonth: 10, provisionLastMonth: 0, provisionDelta: 10, higherGroupLender: '', period: null,
  })) };
  const assets = indexDebtAssets([{ customer: { CifKh: '1' }, matchedCollaterals: [1, 2, 3].map(Id => ({
    Id, CustomerId: 1, Address: 'Nhà ' + Id, Value: 200, LtvPercent: 70,
  })) }]);
  const table = buildGroupedDebtTable(listGroupedDebt(report, report), 'T10/2026', assets);
  render(<DebtTableView pageScroll table={table} label="Chi tiết" emptyText="" />);
  const rows = screen.getByRole('table', { name: 'Chi tiết' }).querySelectorAll('tbody tr');
  expect(rows[0].querySelectorAll('td[rowspan="3"]')).toHaveLength(12);
  for (const row of [rows[1], rows[2]]) expect(row.children).toHaveLength(3);
  const customer = rows[0].closest('tbody.debt-customer');
  expect(customer).toBeTruthy();
  expect(rows[1].parentElement).toBe(customer);
  expect(rows[2].parentElement).toBe(customer);
  expect(rows[3].parentElement).not.toBe(customer);
  expect(rows[4].parentElement).not.toBe(rows[3].parentElement);
  expect(rows[3].children).toHaveLength(15);
  expect(rows[4].textContent).toContain('TỔNG CỘNG');
});
