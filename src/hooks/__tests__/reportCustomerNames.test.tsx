// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import * as XLSX from 'xlsx';
import { useLoanTrackingReport } from '../useLoanTrackingReport';
import { useLeaderReports } from '../useLeaderReports';
import { notifyReportSaved } from '../../lib/reports/reportRefresh';
import { useDepartmentAlerts } from '../useDepartmentAlerts';
import { useAiLoanTrackingImport } from '../useAiLoanTrackingImport';
import { splitChatReportFiles } from '../../lib/reports/splitChatReportFiles';
import { loanTrackingUploadDate } from '../../lib/loanTracking/uploadDate';
import { LoanTrackingWorkspace } from '../../components/reports/LoanTrackingWorkspace';

const mocks = vi.hoisted(() => ({
  fetchCustomerNamesByCifAPI: vi.fn(),
  fetchLoanTrackingPeriods: vi.fn(),
  fetchLoanTrackingRows: vi.fn(),
  fetchLoanTrackingRowsWithKunn: vi.fn(),
  saveLoanTrackingReport: vi.fn(),
  fetchLoanTrackingUploadStamp: vi.fn(),
  fetchDebtReportsAPI: vi.fn(),
  fetchDisbursementReportsAPI: vi.fn(),
  fetchLoanOfficersAPI: vi.fn(),
  loadAlertSnapshot: vi.fn(),
}));

vi.mock('../../lib/api/customerNameApi', () => ({
  fetchCustomerNamesByCifAPI: mocks.fetchCustomerNamesByCifAPI,
}));
vi.mock('../../lib/api/loanTrackingApi', () => ({
  fetchLoanTrackingPeriods: mocks.fetchLoanTrackingPeriods,
  fetchLoanTrackingRows: mocks.fetchLoanTrackingRows,
  fetchLoanTrackingRowsWithKunn: mocks.fetchLoanTrackingRowsWithKunn,
  saveLoanTrackingReport: mocks.saveLoanTrackingReport,
  fetchLoanTrackingUploadStamp: mocks.fetchLoanTrackingUploadStamp,
}));
vi.mock('../../lib/api/debtReportApi', () => ({
  fetchDebtReportsAPI: mocks.fetchDebtReportsAPI,
}));
vi.mock('../../lib/api/disbursementReportApi', () => ({
  fetchDisbursementReportsAPI: mocks.fetchDisbursementReportsAPI,
}));
vi.mock('../../lib/api/loanOfficerApi', () => ({
  fetchLoanOfficersAPI: mocks.fetchLoanOfficersAPI,
}));
vi.mock('../../lib/reports/alertLoader', () => ({
  loadAlertSnapshot: mocks.loadAlertSnapshot,
}));
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'admin-1' }, role: 'master_admin', fullName: 'Admin', roleLoading: false }),
}));
vi.mock('../../context/ModulesContext', () => ({
  useOptionalModules: () => ({ disabledFeatures: [] }),
}));
vi.mock('../useReportOfficers', () => ({
  useReportOfficers: () => ({ codes: new Map([['3151561', 'CB1']]), names: { CB1: 'Cán bộ 1' }, loading: false, error: '' }),
}));

beforeEach(() => {
  mocks.fetchCustomerNamesByCifAPI.mockReset().mockResolvedValue(new Map([['3151561', 'Nguyễn Thị Tuyết Vân']]));
  mocks.fetchLoanTrackingPeriods.mockReset().mockResolvedValue([{ period: '2026-12-09', rowCount: 2, uploadedAt: '2026-12-09T17:05:00Z' }]);
  mocks.fetchLoanTrackingUploadStamp.mockReset().mockResolvedValue(null);
  mocks.fetchLoanTrackingRows.mockReset().mockResolvedValue([
    {
      unitCode: '001', account: '10001', customerCode: '003151561', customerName: 'NGUYEN THI TUYET VAN',
      balance: 100, convertedBalance: 100, rate: 7.5, maturity: '2027-01-01', nextRateDate: '2026-12-10', nextDueDate: '2026-12-20',
    },
    {
      unitCode: '001', account: '10002', customerCode: '009999999', customerName: 'KHACH KHONG CO',
      balance: 50, convertedBalance: 50, rate: 8, maturity: '2027-01-01', nextRateDate: '2026-12-12', nextDueDate: '2026-12-20',
    },
  ]);
  mocks.fetchLoanTrackingRowsWithKunn.mockReset().mockImplementation(async () => mocks.fetchLoanTrackingRows());
  mocks.saveLoanTrackingReport.mockReset().mockResolvedValue(undefined);
  mocks.fetchDebtReportsAPI.mockReset().mockResolvedValue([]);
  mocks.fetchDisbursementReportsAPI.mockReset().mockResolvedValue([
    {
      period: '2026-11-30',
      fileName: 't11.xlsx',
      uploadedAt: '2026-12-01T00:00:00Z',
      uploadedBy: 'admin-1',
      rows: [
        {
          customerCode: '003151561', customerName: 'NGUYEN THI TUYET VAN', openingBalance: 100, disbursed: 50, collected: 0, closingBalance: 150,
          openDate: '2026-11-10', dueDate: '2027-11-10', limit: 0, loanType: 'TDCN', officerCode: 'CB1',
        },
      ],
    },
  ]);
  mocks.fetchLoanOfficersAPI.mockReset().mockResolvedValue({ CB1: 'Cán bộ 1' });
  mocks.loadAlertSnapshot.mockReset().mockResolvedValue({
    customers: [], contracts: [], collaterals: [], creditContracts: [], paidPrincipalMap: {}, periods: [],
    today: '2026-12-10', pledge: { loans: [], links: [], repayments: [], books: [] },
  });
});

afterEach(cleanup);

describe('Ánh xạ tên KH có dấu theo CIF trên các hook báo cáo & tổng quan', () => {
  it('hiện ngày nạp và bảng khoản vay có số quy đổi, tên cán bộ', async () => {
    render(<MemoryRouter><LoanTrackingWorkspace /></MemoryRouter>);
    const table = within(await screen.findByRole('table'));
    expect(within(screen.getByRole('combobox', { name: 'Kỳ đã nạp' })).getByRole('option', { name: '10/12/2026' })).toBeTruthy();
    expect(table.getByRole('columnheader', { name: 'Dư nợ quy đổi' })).toBeTruthy();
    expect(table.getByText('Cán bộ 1')).toBeTruthy();
    expect(table.queryByText('CB1')).toBeNull();
    expect(table.queryByRole('columnheader', { name: 'Dư nợ TCBS' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Nạp file Excel' })).toBeNull();
  });

  it('lưu báo cáo từ Felix theo ngày nạp, chuẩn hóa tên theo CIF và tải lại kỳ vừa lưu', async () => {
    const { result } = renderHook(() => ({ report: useLoanTrackingReport(), assistant: useAiLoanTrackingImport('admin-1', true) }));
    await waitFor(() => expect(result.current.report.rows).toHaveLength(2));
    expect(result.current.report.rows.map(r => r.customerName)).toEqual(['Nguyễn Thị Tuyết Vân', 'KHACH KHONG CO']);

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
      ['Mã đơn vị', 'Số Tài khoản', 'Mã khách hàng', 'Tên khách hàng', 'DUCUOITCBS', 'SODUQUYDOI', 'Lãi suất', 'NGAYDHTCBS', 'NEXTRATEDATE', 'NEXTDUEDATE'],
      ['001', '10001', '003151561', 'NGUYEN THI TUYET VAN', 100, 100, 7.5, '2027-01-01', '2026-12-10', '2026-12-20'],
    ]), 'Sheet1');
    const file = new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer], 'kv.xlsx');

    const { loanTracking } = await splitChatReportFiles([file]);
    const today = loanTrackingUploadDate();
    await act(() => result.current.assistant.prepare(loanTracking!));
    expect(result.current.assistant.draft?.period).toBe(today);
    mocks.fetchLoanTrackingPeriods.mockResolvedValue([{ period: today, rowCount: 1, uploadedAt: new Date().toISOString() }]);
    await act(() => result.current.assistant.save());

    expect(mocks.saveLoanTrackingReport).toHaveBeenCalledTimes(1);
    const savedRows = mocks.saveLoanTrackingReport.mock.calls[0][2] as { customerName: string }[];
    expect(savedRows[0].customerName).toBe('Nguyễn Thị Tuyết Vân');
    expect(mocks.saveLoanTrackingReport).toHaveBeenCalledWith(today, 'kv.xlsx', expect.any(Array), null);
    await waitFor(() => expect(mocks.fetchLoanTrackingPeriods).toHaveBeenCalledTimes(2));
    expect(result.current.report.selectedPeriod).toBe(today);
  });

  it('useLeaderReports: đổi tên có dấu theo CIF trong dữ liệu thu nợ giải ngân trên Tổng quan', async () => {
    const { result } = renderHook(() => useLeaderReports(true));
    await waitFor(() => expect(result.current.reports?.disbursement.data?.rows).toHaveLength(1));
    expect(result.current.reports?.disbursement.data?.rows[0].customerName).toBe('Nguyễn Thị Tuyết Vân');
  });

  it('tải lại Thu nợ giải ngân sau khi trợ lý lưu và không lấy kỳ cuối tháng suy ra từ tệp cũ', async () => {
    const { result } = renderHook(() => useLeaderReports(true));
    await waitFor(() => expect(result.current.reports?.disbursement.data?.period).toBe('2026-11-30'));
    const old = { period: '2026-12-31', fileName: 'THU NO - GIAI NGAN 15.12.csv', rows: [] };
    mocks.fetchDisbursementReportsAPI.mockResolvedValue([old]);
    act(() => notifyReportSaved({ kind: 'disbursement', period: '2026-12-15' }));
    await waitFor(() => expect(result.current.reports?.disbursement.data?.period).toBe('2026-12-15'));
    mocks.fetchDisbursementReportsAPI.mockResolvedValue([old, { ...old, period: '2026-12-16', fileName: '16.12.csv' }]);
    act(() => notifyReportSaved({ kind: 'disbursement', period: '2026-12-16' }));
    await waitFor(() => expect(result.current.reports?.disbursement.data?.period).toBe('2026-12-16'));
  });

  it('useDepartmentAlerts: đổi tên có dấu theo CIF ở cảnh báo điều chỉnh lãi suất và fallback khi API tên lỗi', async () => {
    const { result } = renderHook(() => useDepartmentAlerts());
    await waitFor(() => expect(result.current.rate?.rows).toHaveLength(2));
    expect(result.current.rate?.rows.map(r => r.customerName)).toEqual(['Nguyễn Thị Tuyết Vân', 'KHACH KHONG CO']);

    mocks.fetchCustomerNamesByCifAPI.mockRejectedValueOnce(new Error('network error'));
    const fallback = renderHook(() => useDepartmentAlerts());
    await waitFor(() => expect(fallback.result.current.rate?.rows).toHaveLength(2));
    expect(fallback.result.current.rate?.rows.map(r => r.customerName)).toEqual(['NGUYEN THI TUYET VAN', 'KHACH KHONG CO']);
  });
});
