// @vitest-environment jsdom

import { describe, it, expect, vi, beforeAll, beforeEach, afterEach, onTestFinished } from 'vitest';
import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import type { Collateral, Customer, LoanContract, CreditContract, RepaymentSchedule } from '../../types';

vi.mock('../../lib/api/customerClassificationApi', () => ({
  fetchCustomerClassificationAPI: async (ids: number[]) => new Map(ids.map(id => [id, { HasLoan: true }])),
}));

const khach: Customer = {
  Id: 1, CifKh: '9632203', FullName: 'NGÔ NHỊ ĐẠT',
} as Customer;

const hdtd: CreditContract = {
  Id: 10, CustomerId: 1,
  HdtdNumber: '2002/HĐTD/9632203',
  LoanMethod: 'Hạn mức tín dụng',
  ContractAmount: 3_000_000_000,
  ContractStartDate: '2026-03-15',
  ContractEndDate: '2027-03-15',
} as CreditContract;

const kunn = (id: number, so: string, tien: number): LoanContract => ({
  Id: id, CustomerId: 1, CreditContractId: 10,
  ContractNumber: so, ContractType: 0,
  LoanMethod: 'Hạn mức tín dụng',
  ContractAmount: 3_000_000_000,
  LoanAmount: tien, CurrentBalance: tien,
  DisbursementDate: '2026-05-08',
  KunnDueDate: '2026-09-23',
  KunnTenor: '5 tháng',
  RepaymentStartDate: '2026-06-15',
  InterestRate: 0.095,
  PrincipalRepaymentMethod: 'Gốc trả cuối kỳ',
  DebtGroup: 1,
} as LoanContract);

const danhSachKunn = [
  kunn(1047, '2002/HĐTD/9632203/GNN-01', 500_000_000),
  kunn(1048, '2002/HĐTD/9632203/GNN-02', 400_000_000),
  { ...kunn(1049, 'KHAC/GNN-01', 100_000_000), CreditContractId: 11 },
];

vi.mock('../../lib/api', () => ({
  fetchCustomersAPI: vi.fn(async () => [khach]),
  fetchPledgeLoanBundleByCustomerAPI: async () => ({ loans: [], links: [], repayments: [] }),
  fetchContractsByCustomerAPI: vi.fn(async () => danhSachKunn),
  fetchCollateralsByCustomerAPI: vi.fn(async () => []),
  fetchCreditContractsByCustomerAPI: vi.fn(async () => [hdtd, { ...hdtd, Id: 11, HdtdNumber: 'HDTD-B' }, { ...hdtd, Id: 12, HdtdNumber: 'HDTD-EMPTY' }]),
  fetchCardContractsByCustomerAPI: vi.fn(async () => []),
  fetchRepaymentSchedulesAPI: vi.fn(async (): Promise<RepaymentSchedule[]> => []),
  saveContractAPI: vi.fn(),
  saveKunnPrincipalPlanAPI: vi.fn(),
  deleteContractAPI: vi.fn(),
  bulkSaveRepaymentSchedulesAPI: vi.fn(),
  deleteRepaymentSchedulesByContractAPI: vi.fn(),
  deleteRepaymentSchedulesByIdsAPI: vi.fn(),
}));

import { LoanPortfolioView } from '../views/LoanPortfolioView';
import { ThemeProvider } from '../../context/ThemeContext';
import { LanguageProvider } from '../../context/LanguageContext';
import { LoanWorkspaceLayout } from '../views/LoanWorkspaceLayout';

vi.mock('../../context/ModulesContext', () => ({ useModules: () => ({ allowed: ['credit'] }) }));
vi.mock('../../hooks/useCustomerContext', () => ({ useCustomerContext: () => ({ customer: null, summary: null, loading: false, error: null }) }));

function dungLen(customerId?: number) {
  const duongDan = customerId ? `/customers/${customerId}/loans` : '/loans';
  return render(
    <MemoryRouter initialEntries={[duongDan]}>
      <ThemeProvider>
        <LanguageProvider>
        <Routes>
          <Route path="/loans" element={<LoanPortfolioView />} />
          <Route path="/customers/:customerId/loans" element={<LoanPortfolioView />} />
        </Routes>
        </LanguageProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

let loiRender: string[] = [];

beforeAll(async () => {
  await import('../portfolio/KunnForm');
});

beforeEach(() => {
  loiRender = [];
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    loiRender.push(args.map(String).join(' '));
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('LoanPortfolioView — tab KUNN dựng được lên', () => {
  it('mở tab lịch trước khi chọn KUNN và đổi giữa KUNN có lịch và chưa có lịch', async () => {
    const api = await import('../../lib/api');
    vi.mocked(api.fetchRepaymentSchedulesAPI).mockImplementation(async id => id === 1047 ? [{
      Id: 80, ContractId: 1047, PeriodNumber: 1, DueDate: '2026-06-15',
      PrincipalAmount: 10_000_000, InterestAmount: 500_000, IsPaid: false,
    } as RepaymentSchedule] : []);
    onTestFinished(() => { vi.mocked(api.fetchRepaymentSchedulesAPI).mockImplementation(async () => []); });
    render(<MemoryRouter initialEntries={['/customers/1/loans']}>
      <ThemeProvider><LanguageProvider><Routes><Route element={<LoanWorkspaceLayout />}>
        <Route path="/customers/:customerId/loans" element={<LoanPortfolioView />} />
        <Route path="/customers/:customerId/loans/:kunnId/schedule" element={<LoanPortfolioView />} />
      </Route></Routes></LanguageProvider></ThemeProvider>
    </MemoryRouter>);
    fireEvent.click(screen.getByRole('tab', { name: 'Lịch trả nợ KUNN' }));
    await screen.findByRole('option', { name: /2002\/HĐTD\/9632203\/GNN-01.*500.000.000.*08\/05\/2026/ });
    expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'KUNN' }).value).toBe('');
    fireEvent.change(screen.getByRole('combobox', { name: 'KUNN' }), { target: { value: '1047' } });
    expect(await screen.findByRole('cell', { name: '15/06/2026' })).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Thu chi tiết theo kỳ' }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.change(screen.getByRole('combobox', { name: 'KUNN' }), { target: { value: '1048' } });
    expect(screen.queryByRole('cell', { name: '15/06/2026' })).toBeNull();
    expect(await screen.findByText('KUNN này chưa có lịch trả nợ.')).toBeTruthy();
  });
  it('mở lịch của chính KUNN đang xem trong danh sách khoản vay', async () => {
    const api = await import('../../lib/api');
    vi.mocked(api.fetchRepaymentSchedulesAPI).mockImplementation(async id => id === 1048 ? [{
      Id: 81, ContractId: 1048, PeriodNumber: 1, DueDate: '2026-07-20',
      PrincipalAmount: 400_000_000, InterestAmount: 500_000, IsPaid: false,
    } as RepaymentSchedule] : []);
    onTestFinished(() => { vi.mocked(api.fetchRepaymentSchedulesAPI).mockImplementation(async () => []); });
    render(<MemoryRouter initialEntries={['/customers/1/loans']}>
      <ThemeProvider><LanguageProvider><Routes><Route element={<LoanWorkspaceLayout />}>
        <Route path="/customers/:customerId/loans" element={<LoanPortfolioView />} />
        <Route path="/customers/:customerId/loans/:kunnId/schedule" element={<LoanPortfolioView />} />
      </Route></Routes></LanguageProvider></ThemeProvider>
    </MemoryRouter>);
    fireEvent.click(await screen.findByText(danhSachKunn[1].ContractNumber!));
    fireEvent.click(screen.getByRole('tab', { name: 'Lịch trả nợ KUNN' }));
    expect(await screen.findByRole('cell', { name: '20/07/2026' })).toBeTruthy();
    expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'KUNN' }).value).toBe('1048');
  });
  it('hiển thị phương thức mới từ HĐTD cho KUNN đã có, kể cả KUNN cũ chưa gắn ID', async () => {
    const api = await import('../../lib/api');
    vi.mocked(api.fetchCreditContractsByCustomerAPI).mockResolvedValueOnce([{ ...hdtd, LoanMethod: 'Cho vay từng lần' }]);
    vi.mocked(api.fetchContractsByCustomerAPI).mockResolvedValueOnce([
      danhSachKunn[0], { ...danhSachKunn[1], CreditContractId: null }, danhSachKunn[2],
    ]);
    dungLen(1);
    await waitFor(() => expect(screen.getAllByRole('cell', { name: 'Cho vay từng lần' })).toHaveLength(2));
    expect(screen.getAllByRole('cell', { name: 'Hạn mức tín dụng' })).toHaveLength(1);
  });
  it('cho sửa số tháng ân hạn mà vẫn giữ ngày trả gốc đã khai', async () => {
    const api = await import('../../lib/api');
    const loan = {
      ...danhSachKunn[0],
      CollateralId: 27,
      PrincipalRepaymentMethod: 'Trả đều hàng tháng',
      DisbursementDate: '2025-12-17',
      RepaymentStartDate: '2025-12-20',
      PrincipalRepaymentStartDate: '2027-01-20',
      PrincipalGracePeriodMonths: 6,
      KunnDueDate: '2027-11-20',
      KunnTenor: '24 tháng',
    };
    const paid = {
      Id: 91, ContractId: loan.Id, PeriodNumber: 1, DueDate: '2025-12-20',
      PrincipalAmount: 0, InterestAmount: 390_411, IsPaid: true, ActualPaidInterest: 390_411,
    } as RepaymentSchedule;
    vi.mocked(api.fetchContractsByCustomerAPI).mockResolvedValueOnce([loan]);
    vi.mocked(api.fetchCreditContractsByCustomerAPI).mockResolvedValueOnce([{ ...hdtd, LoanMethod: 'Cho vay từng lần' }]);
    vi.mocked(api.fetchRepaymentSchedulesAPI).mockResolvedValue([paid]);
    onTestFinished(() => { vi.mocked(api.fetchRepaymentSchedulesAPI).mockResolvedValue([]); });
    vi.mocked(api.saveContractAPI).mockClear().mockImplementationOnce(async payload => ({ ...loan, ...payload }));
    vi.mocked(api.bulkSaveRepaymentSchedulesAPI).mockClear();
    vi.mocked(api.saveKunnPrincipalPlanAPI).mockClear();

    dungLen(1);
    fireEvent.click(await screen.findByText(loan.ContractNumber!));
    const gracePeriod = await screen.findByRole<HTMLSelectElement>('combobox', { name: 'Ân hạn gốc (tháng)' });
    expect(gracePeriod.disabled).toBe(false);
    expect(gracePeriod.selectedOptions[0].textContent).toBe('6 tháng');
    fireEvent.change(gracePeriod, { target: { value: '12' } });
    expect(gracePeriod.selectedOptions[0].textContent).toBe('12 tháng');
    expect(screen.getByLabelText<HTMLInputElement>('Ngày bắt đầu trả gốc').value).toBe('20/01/2027');
    fireEvent.click(screen.getByRole('button', { name: 'CẬP NHẬT KUNN NÀY' }));

    expect(await screen.findByText(`Đã cập nhật KUNN ${loan.ContractNumber}`)).toBeTruthy();
    expect(api.saveContractAPI).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      PrincipalGracePeriodMonths: 12, PrincipalRepaymentStartDate: '2027-01-20',
    }));
    expect(api.saveKunnPrincipalPlanAPI).not.toHaveBeenCalled();
    expect(api.bulkSaveRepaymentSchedulesAPI).not.toHaveBeenCalled();
  });
  it('nhận cờ không có TSBĐ từ HĐTD khi mở form KUNN', async () => {
    const api = await import('../../lib/api');
    vi.mocked(api.fetchCreditContractsByCustomerAPI).mockResolvedValueOnce([
      hdtd, { ...hdtd, Id: 13, HdtdNumber: 'HDTD-TIN-CHAP', IsUnsecured: true },
    ]);
    dungLen(1);
    fireEvent.click(await screen.findByRole('button', { name: /HDTD-TIN-CHAP.*0 KUNN/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Giải ngân KUNN mới/i }));
    expect(await screen.findByText('Không có TSBĐ theo HĐTD')).toBeTruthy();
    expect(screen.queryByText('HĐTD chưa gán TSBĐ. Gán ở tab Hợp Đồng Tín Dụng.')).toBeNull();
  });
  it('giải ngân từng lần theo 72 tháng của HĐTD và lưu đúng hai mức gốc trên GNN', async () => {
    const api = await import('../../lib/api');
    const parent = {
      ...hdtd, LoanMethod: 'Cho vay từng lần', IsUnsecured: true, LoanTenorMonths: 72,
      ContractStartDate: '2025-12-19', ContractEndDate: '2031-12-20',
    };
    vi.mocked(api.fetchCreditContractsByCustomerAPI).mockResolvedValueOnce([parent]);
    vi.mocked(api.fetchContractsByCustomerAPI).mockResolvedValueOnce([]);
    vi.mocked(api.saveContractAPI).mockClear().mockImplementationOnce(async payload => ({ ...danhSachKunn[0], ...payload }));
    vi.mocked(api.bulkSaveRepaymentSchedulesAPI).mockClear();
    dungLen(1);
    await screen.findByRole('button', { name: /2002\/HĐTD\/9632203.*0 KUNN/ });
    fireEvent.click(screen.getByRole('button', { name: /Giải ngân KUNN mới/i }));
    const endDate = await screen.findByLabelText<HTMLInputElement>('Ngày kết thúc KUNN');
    expect(screen.queryByText('Thời hạn KUNN *')).toBeNull();
    expect(endDate.value).toBe('20/12/2031');
    for (const [label, value] of [
      ['Ngày giải ngân (bắt đầu KUNN)', '19/12/2025'],
      ['Ngày bắt đầu trả lãi', '15/01/2026'],
      ['Ngày bắt đầu trả gốc', '15/01/2026'],
    ]) {
      const field = screen.getByLabelText(label);
      fireEvent.change(field, { target: { value } });
      fireEvent.blur(field);
    }
    expect(endDate.value).toBe('20/12/2031');
    fireEvent.change(screen.getByPlaceholderText('650.000.000'), { target: { value: '1300000000' } });
    const principal = screen.getByText('Gốc mỗi kỳ theo GNN').parentElement!.querySelector('input')!;
    fireEvent.change(principal, { target: { value: '18056000' } });
    fireEvent.click(screen.getByRole('button', { name: 'THÊM MỚI KUNN' }));
    await screen.findByText(/Đã giải ngân KUNN mới/);
    expect(api.saveContractAPI).toHaveBeenCalledWith(expect.objectContaining({
      KunnTenor: '72 tháng', LoanTenorMonths: 72, KunnDueDate: '2031-12-20', MonthlyPrincipalAmount: 18_056_000,
    }));
    const rows = vi.mocked(api.bulkSaveRepaymentSchedulesAPI).mock.calls[0][0];
    expect(rows).toHaveLength(72);
    expect(rows.at(-1)).toMatchObject({ PrincipalAmount: 18_024_000 });
  });
  it('mở KUNN cũ thiếu kỳ hạn, lấy 120 tháng từ HĐTD và giữ ngày đáo hạn đã lưu', async () => {
    const api = await import('../../lib/api');
    const loan = {
      ...danhSachKunn[0], ContractNumber: 'PNAT.CN.02230924/GNN01', ContractType: 1, LoanMethod: null,
      LoanAmount: 900_000_000, CurrentBalance: 900_000_000,
      ContractStartDate: null, ContractEndDate: null, LoanTenorMonths: null, KunnTenor: null,
      DisbursementDate: '2024-10-01', KunnDueDate: '2034-10-01',
      RepaymentStartDate: null, PrincipalRepaymentStartDate: null, PrincipalRepaymentMethod: null,
    } as LoanContract;
    vi.mocked(api.fetchCreditContractsByCustomerAPI).mockResolvedValueOnce([{
      ...hdtd, HdtdNumber: 'PNAT.CN.02230924', LoanMethod: 'Cho vay từng lần',
      ContractStartDate: '2024-09-28', ContractEndDate: '2034-09-28', LoanTenorMonths: 120, IsUnsecured: true,
    }]);
    vi.mocked(api.fetchContractsByCustomerAPI).mockResolvedValueOnce([loan]);
    vi.mocked(api.saveContractAPI).mockClear().mockImplementationOnce(async payload => ({ ...loan, ...payload }));
    vi.mocked(api.bulkSaveRepaymentSchedulesAPI).mockClear();

    dungLen(1);
    fireEvent.click(await screen.findByText(loan.ContractNumber!));
    expect(await screen.findByPlaceholderText('7.500.000')).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>('Ngày kết thúc KUNN').value).toBe('01/10/2034');

    fireEvent.click(screen.getByRole('button', { name: 'CẬP NHẬT KUNN NÀY' }));
    await screen.findByText(`Đã cập nhật KUNN ${loan.ContractNumber}`);
    expect(api.saveContractAPI).toHaveBeenCalledWith(expect.objectContaining({
      LoanTenorMonths: 120, KunnTenor: '120 tháng', KunnDueDate: '2034-10-01',
    }));
    const rows = vi.mocked(api.bulkSaveRepaymentSchedulesAPI).mock.calls[0][0];
    expect(rows).toHaveLength(120);
    expect(rows[0].PrincipalAmount).toBe(7_500_000);
    expect(rows.reduce((sum, row) => sum + (row.PrincipalAmount ?? 0), 0)).toBe(loan.LoanAmount);
  });
  it('lưu đợt điều chỉnh lãi giữa kỳ, chỉ cập nhật lãi kỳ bị ảnh hưởng và chưa thu', async () => {
    const api = await import('../../lib/api');
    const loan = {
      ...danhSachKunn[0], CollateralId: 27, PreferentialRate: 0.08,
      PreferentialPeriodMonths: 12, InterestRate: 0.08,
    };
    const paid = {
      Id: 80, ContractId: loan.Id, PeriodNumber: 1, DueDate: '2026-06-15',
      PrincipalAmount: 0, InterestAmount: 3_000_000, TotalAmount: 3_000_000,
      IsPaid: true, ActualPaidInterest: 3_000_000,
    } as RepaymentSchedule;
    const unpaid = {
      ...paid, Id: 81, PeriodNumber: 2, DueDate: '2026-07-15',
      IsPaid: false, ActualPaidInterest: 0,
    };
    vi.mocked(api.fetchContractsByCustomerAPI).mockResolvedValueOnce([loan]);
    vi.mocked(api.fetchRepaymentSchedulesAPI).mockResolvedValue([paid, unpaid]);
    onTestFinished(() => { vi.mocked(api.fetchRepaymentSchedulesAPI).mockResolvedValue([]); });
    vi.mocked(api.saveContractAPI).mockImplementationOnce(async payload => ({ ...loan, ...payload, Id: loan.Id }));
    vi.mocked(api.bulkSaveRepaymentSchedulesAPI).mockClear();
    vi.mocked(api.deleteRepaymentSchedulesByIdsAPI).mockClear();
    dungLen(1);
    fireEvent.click(await screen.findByText(loan.ContractNumber!));
    const adjustment = (await screen.findByText(/THÊM ĐỢT ĐIỀU CHỈNH LÃI SUẤT MỚI/)).parentElement!;
    fireEvent.change(adjustment.querySelector('input[type="date"]')!, { target: { value: '2026-07-01' } });
    fireEvent.change(screen.getByPlaceholderText('9.2'), { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: /Thêm đợt điều chỉnh LS này/ }));
    fireEvent.click(screen.getByRole('button', { name: 'CẬP NHẬT KUNN NÀY' }));
    expect(await screen.findByText(`Đã cập nhật KUNN ${loan.ContractNumber}`)).toBeTruthy();
    const interest = Math.round(500_000_000 * (0.08 * 16 + 0.12 * 14) / 365);
    expect(api.bulkSaveRepaymentSchedulesAPI).toHaveBeenCalledExactlyOnceWith([
      { ...unpaid, InterestAmount: interest, TotalAmount: interest },
    ]);
    expect(api.deleteRepaymentSchedulesByIdsAPI).not.toHaveBeenCalled();
  });
  it('đổi ngày trả nợ từ chi tiết KUNN và chỉ ghi lại các kỳ chưa thu', async () => {
    const api = await import('../../lib/api');
    const loan = {
      ...danhSachKunn[0], CollateralId: 27, RepaymentStartDate: '2026-05-09', LoanAmount: 500_000_000,
      PreferentialRate: 0.095, PreferentialPeriodMonths: 12,
    };
    const firstInterest = Math.round(loan.LoanAmount * 0.095 / 365);
    const paid = {
      Id: 90, ContractId: loan.Id, PeriodNumber: 1, DueDate: '2026-05-09',
      PrincipalAmount: 0, InterestAmount: firstInterest, TotalAmount: firstInterest,
      IsPaid: true, PaymentDate: '2026-05-09', ActualPaidInterest: firstInterest,
    } as RepaymentSchedule;
    const unpaid = { ...paid, Id: 91, PeriodNumber: 2, DueDate: '2026-06-09',
      IsPaid: false, PaymentDate: null, ActualPaidInterest: 0 };
    const final = { ...unpaid, Id: 92, PeriodNumber: 3, DueDate: '2026-09-23',
      PrincipalAmount: loan.LoanAmount };
    vi.mocked(api.fetchContractsByCustomerAPI).mockResolvedValueOnce([loan]);
    vi.mocked(api.fetchRepaymentSchedulesAPI).mockResolvedValue([paid, unpaid, final]);
    onTestFinished(() => { vi.mocked(api.fetchRepaymentSchedulesAPI).mockResolvedValue([]); });
    vi.mocked(api.saveContractAPI).mockImplementationOnce(async payload => ({ ...loan, ...payload, Id: loan.Id }));
    vi.mocked(api.bulkSaveRepaymentSchedulesAPI).mockClear();
    vi.mocked(api.deleteRepaymentSchedulesByIdsAPI).mockClear();
    dungLen(1);
    fireEvent.click(await screen.findByText(loan.ContractNumber!));
    const date = await screen.findByDisplayValue('09/05/2026');
    fireEvent.change(date, { target: { value: '15/06/2026' } });
    fireEvent.blur(date);
    fireEvent.click(screen.getByRole('button', { name: 'CẬP NHẬT KUNN NÀY' }));
    expect(await screen.findByText(`Đã cập nhật KUNN ${loan.ContractNumber}`)).toBeTruthy();
    expect(api.saveContractAPI).toHaveBeenCalledWith(expect.objectContaining({ RepaymentStartDate: '2026-06-15' }));
    expect(api.bulkSaveRepaymentSchedulesAPI).toHaveBeenCalledExactlyOnceWith([
      expect.objectContaining({ Id: unpaid.Id, DueDate: '2026-06-15', PrincipalAmount: 0 }),
      expect.objectContaining({ Id: final.Id, DueDate: final.DueDate, PrincipalAmount: loan.LoanAmount }),
    ]);
    expect(api.deleteRepaymentSchedulesByIdsAPI).not.toHaveBeenCalled();
  });
  it.each([false, true])('khai ngày gốc riêng khi kỳ lãi đầu đã thu: %s', async collected => {
    const api = await import('../../lib/api');
    const loan = {
      ...danhSachKunn[0], CollateralId: 27, LoanMethod: 'Cho vay từng lần',
      PrincipalRepaymentMethod: 'Trả đều hàng tháng', RepaymentStartDate: '2026-05-09',
    };
    const first = {
      Id: 98, ContractId: loan.Id, PeriodNumber: 1, DueDate: '2026-05-09',
      PrincipalAmount: 100_000_000, InterestAmount: 130_137,
      IsPaid: collected, ActualPaidPrincipal: collected ? 100_000_000 : 0,
    } as RepaymentSchedule;
    vi.mocked(api.fetchContractsByCustomerAPI).mockResolvedValueOnce([loan]);
    vi.mocked(api.fetchCreditContractsByCustomerAPI).mockResolvedValueOnce([{ ...hdtd, LoanMethod: loan.LoanMethod }]);
    const later = ['2026-06-09', '2026-07-09', '2026-08-09', '2026-09-23'].map((date, index) => ({
      ...first, Id: 99 + index, PeriodNumber: 2 + index, DueDate: date,
      IsPaid: false, ActualPaidPrincipal: 0, ActualPaidInterest: 0,
    }));
    vi.mocked(api.fetchRepaymentSchedulesAPI).mockResolvedValue([first, ...later]);
    vi.mocked(api.saveContractAPI).mockReset();
    vi.mocked(api.saveKunnPrincipalPlanAPI).mockClear();
    vi.mocked(api.bulkSaveRepaymentSchedulesAPI).mockClear();
    onTestFinished(() => { vi.mocked(api.fetchRepaymentSchedulesAPI).mockResolvedValue([]); });
    vi.mocked(api.saveContractAPI).mockImplementation(async payload => ({ ...loan, ...payload, Id: loan.Id }));

    dungLen(1);
    fireEvent.click(await screen.findByText(loan.ContractNumber!));
    expect((await screen.findByLabelText<HTMLInputElement>('Ngày bắt đầu trả lãi')).value).toBe('09/05/2026');
    const principalStart = screen.getByLabelText('Ngày bắt đầu trả gốc');
    fireEvent.change(principalStart, { target: { value: '09/06/2026' } });
    fireEvent.blur(principalStart);
    fireEvent.click(screen.getByRole('button', { name: 'CẬP NHẬT KUNN NÀY' }));

    expect(await screen.findByText(`Đã cập nhật KUNN ${loan.ContractNumber}`)).toBeTruthy();
    const updated = expect.objectContaining({ ...first, PrincipalAmount: 0, TotalAmount: first.InterestAmount });
    if (collected) {
      expect(api.saveContractAPI).toHaveBeenCalledExactlyOnceWith(expect.not.objectContaining({ PrincipalRepaymentStartDate: '2026-06-09' }));
      expect(api.saveKunnPrincipalPlanAPI).toHaveBeenCalledExactlyOnceWith(loan,
        expect.objectContaining({ PrincipalRepaymentStartDate: '2026-06-09', DebtGroup: expect.any(Number) }),
        [first, ...later], [updated, ...later.slice(0, 3), expect.objectContaining({ ...later[3], PrincipalAmount: 200_000_000, TotalAmount: 200_130_137 })]);
      expect(api.bulkSaveRepaymentSchedulesAPI).not.toHaveBeenCalled();
    } else {
      expect(api.saveContractAPI).toHaveBeenCalledWith(expect.objectContaining({
        RepaymentStartDate: '2026-05-09', PrincipalRepaymentStartDate: '2026-06-09',
      }));
      expect(api.bulkSaveRepaymentSchedulesAPI).toHaveBeenCalledExactlyOnceWith(expect.arrayContaining([
        expect.objectContaining({ Id: first.Id, PrincipalAmount: 0, InterestAmount: 130_137 }),
      ]));
    }
  });
  it('lưu mức gốc trên GNN cùng lịch, giữ nguyên 13.890.000 đã thu', async () => {
    const api = await import('../../lib/api');
    const loan = {
      ...danhSachKunn[0], CollateralId: 27, LoanMethod: 'Cho vay từng lần', LoanAmount: 69_450_000,
      PrincipalRepaymentMethod: 'Trả đều hàng tháng', RepaymentStartDate: '2026-05-09',
      PrincipalRepaymentStartDate: '2026-05-09', KunnDueDate: '2026-09-09', MonthlyPrincipalAmount: 13_890_000,
    };
    const schedules = ['2026-05-09', '2026-06-09', '2026-07-09', '2026-08-09', '2026-09-09'].map((DueDate, index) => ({
      Id: 900 + index, ContractId: loan.Id, PeriodNumber: index + 1, DueDate,
      PrincipalAmount: 13_890_000, InterestAmount: 130_137, TotalAmount: 14_020_137,
      IsPaid: index === 0, ActualPaidPrincipal: index === 0 ? 13_890_000 : 0, ActualPaidInterest: index === 0 ? 130_137 : 0,
    } as RepaymentSchedule));
    vi.mocked(api.fetchContractsByCustomerAPI).mockResolvedValueOnce([loan]);
    vi.mocked(api.fetchCreditContractsByCustomerAPI).mockResolvedValueOnce([{ ...hdtd, LoanMethod: loan.LoanMethod }]);
    vi.mocked(api.fetchRepaymentSchedulesAPI).mockResolvedValue(schedules);
    vi.mocked(api.saveContractAPI).mockClear().mockImplementationOnce(async payload => ({ ...loan, ...payload, Id: loan.Id }));
    vi.mocked(api.saveKunnPrincipalPlanAPI).mockClear();
    onTestFinished(() => { vi.mocked(api.fetchRepaymentSchedulesAPI).mockResolvedValue([]); });

    dungLen(1);
    fireEvent.click(await screen.findByText(loan.ContractNumber!));
    fireEvent.change(await screen.findByDisplayValue('13.890.000'), { target: { value: '13900000' } });
    fireEvent.click(screen.getByRole('button', { name: 'CẬP NHẬT KUNN NÀY' }));

    expect(await screen.findByText(`Đã cập nhật KUNN ${loan.ContractNumber}`)).toBeTruthy();
    expect(api.saveContractAPI).toHaveBeenCalledExactlyOnceWith(expect.not.objectContaining({ MonthlyPrincipalAmount: 13_900_000 }));
    expect(api.saveKunnPrincipalPlanAPI).toHaveBeenCalledExactlyOnceWith(loan,
      expect.objectContaining({ MonthlyPrincipalAmount: 13_900_000 }), schedules, expect.arrayContaining([
        expect.objectContaining({ ...schedules[0], PrincipalAmount: 13_900_000, TotalAmount: 14_030_137 }),
        expect.objectContaining({ ...schedules[4], PrincipalAmount: 13_850_000, TotalAmount: 13_980_137 }),
      ]));
  });
  it('lưu thông tin KUNN hạn mức cũ mà không đổi cách trả gốc hoặc ghi lại lịch', async () => {
    const api = await import('../../lib/api');
    const loan = {
      ...danhSachKunn[0], CollateralId: 27,
      PrincipalRepaymentMethod: 'Trả đều hàng tháng', MonthlyPrincipalAmount: 100_000_000,
    };
    vi.mocked(api.fetchContractsByCustomerAPI).mockResolvedValueOnce([loan]);
    vi.mocked(api.saveContractAPI).mockClear().mockResolvedValueOnce(loan);
    vi.mocked(api.bulkSaveRepaymentSchedulesAPI).mockClear();
    vi.mocked(api.deleteRepaymentSchedulesByIdsAPI).mockClear();
    dungLen(1);
    fireEvent.click(await screen.findByText(loan.ContractNumber!));
    expect((await screen.findByDisplayValue('Gốc trả cuối kỳ') as HTMLSelectElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'CẬP NHẬT KUNN NÀY' }));
    expect(await screen.findByText(`Đã cập nhật KUNN ${loan.ContractNumber}`)).toBeTruthy();
    expect(api.saveContractAPI).toHaveBeenCalledWith(expect.objectContaining({
      PrincipalRepaymentMethod: loan.PrincipalRepaymentMethod, MonthlyPrincipalAmount: loan.MonthlyPrincipalAmount,
    }));
    expect(api.bulkSaveRepaymentSchedulesAPI).not.toHaveBeenCalled();
    expect(api.deleteRepaymentSchedulesByIdsAPI).not.toHaveBeenCalled();
  });
  it.each([10, null])('hiện TSBĐ của HĐTD khi KUNN chưa có liên kết riêng (CreditContractId %s)', async creditContractId => {
    const api = await import('../../lib/api');
    const loan = { ...danhSachKunn[0], CreditContractId: creditContractId, CollateralIds: null, CollateralId: null };
    vi.mocked(api.fetchContractsByCustomerAPI).mockResolvedValueOnce([loan]);
    vi.mocked(api.fetchCreditContractsByCustomerAPI).mockResolvedValueOnce([
      { ...hdtd, CollateralIds: '27', IsUnsecured: false },
    ]);
    vi.mocked(api.fetchCollateralsByCustomerAPI).mockResolvedValueOnce([
      { Id: 27, CustomerId: 1, AssetCode: 'TS-HĐTD-27', AssetType: 'BDS_1', AppraisedValue: 500_000_000 } as Collateral,
    ]);
    vi.mocked(api.saveContractAPI).mockResolvedValueOnce({
      ...loan, CreditContractId: 10, CollateralIds: '27', CollateralId: 27,
    });

    dungLen(1);
    fireEvent.click(await screen.findByText(loan.ContractNumber!));
    expect(await screen.findByText('TS-HĐTD-27')).toBeTruthy();
    expect(screen.queryByText('HĐTD chưa gán TSBĐ. Gán ở tab Hợp Đồng Tín Dụng.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'CẬP NHẬT KUNN NÀY' }));
    expect(await screen.findByText(`Đã cập nhật KUNN ${loan.ContractNumber}`)).toBeTruthy();
    expect(api.saveContractAPI).toHaveBeenLastCalledWith(expect.objectContaining({
      Id: loan.Id, CreditContractId: 10, CollateralIds: '27', CollateralId: 27, LoanAmount: loan.LoanAmount,
    }));
  });
  it('filters linked HĐTD in both the KUNN list and the selected repayment schedule', async () => {
    dungLen(1);
    await screen.findByText('KHAC/GNN-01');
    fireEvent.click(await screen.findByRole('button', { name: /HDTD-B.*1 KUNN/ }));
    expect(screen.queryByText('2002/HĐTD/9632203/GNN-01')).toBeNull();
    fireEvent.click(screen.getByText('KHAC/GNN-01'));
    fireEvent.click(screen.getByRole('button', { name: /Lịch trả nợ KUNN/ }));
    await screen.findByText('Khế ước nhận nợ');
    fireEvent.click(screen.getByRole('button', { name: /2002\/HĐTD\/9632203.*2 KUNN/ }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Lịch trả nợ KUNN/ }).textContent).toContain('2002/HĐTD/9632203/GNN-01');
    });
    expect(screen.queryByText('KHAC/GNN-01')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /HDTD-EMPTY.*0 KUNN/ }));
    expect(screen.queryByText('Khế ước nhận nợ')).toBeNull();
    expect(screen.getByRole('button', { name: 'Danh sách KUNN (0)' })).toBeTruthy();
  });

  it('render được khi chưa chọn khách hàng nào', () => {
    dungLen();
    expect(loiRender).toEqual([]);
  });

  it('chọn khách hàng thì hiện danh sách KUNN, không trắng trang', async () => {
    dungLen(1);

    await waitFor(() => {
      expect(screen.getByText('2002/HĐTD/9632203/GNN-01')).toBeTruthy();
    });

    expect(screen.getByText('2002/HĐTD/9632203/GNN-02')).toBeTruthy();
  });

  it('không ném lỗi runtime nào trong lúc render', async () => {
    dungLen(1);

    await waitFor(() => {
      expect(screen.getByText('2002/HĐTD/9632203/GNN-01')).toBeTruthy();
    });

    const nghiemTrong = loiRender.filter(
      m => /ReferenceError|Cannot access|is not defined|is not a function/.test(m)
    );
    expect(nghiemTrong).toEqual([]);
  });
});

describe('LoanPortfolioView — lỗi tải không hiện như danh sách rỗng', () => {
  it('nạp KUNN lỗi thì hiện nguyên thông điệp lỗi, không hiện câu "Chưa có Giấy Nhận Nợ"', async () => {
    const api = await import('../../lib/api');
    vi.mocked(api.fetchContractsByCustomerAPI).mockRejectedValueOnce(new Error('Không nạp được danh sách KUNN: permission denied'));
    dungLen(1);
    const alerts = await screen.findAllByRole('alert');
    expect(alerts.some(a => a.textContent === 'Không nạp được danh sách KUNN: permission denied')).toBe(true);
    expect(screen.queryByText(/Chưa có Giấy Nhận Nợ/)).toBeNull();
  });

  it('nạp lịch một KUNN lỗi thì báo trên bảng KUNN', async () => {
    const api = await import('../../lib/api');
    vi.mocked(api.fetchRepaymentSchedulesAPI).mockImplementation(async (id: number) => {
      if (id === 1048) throw new Error('Không nạp được lịch trả nợ: network');
      return [];
    });
    dungLen(1);
    try {
      await screen.findByText('Chưa nạp được lịch trả nợ của 2002/HĐTD/9632203/GNN-02: Không nạp được lịch trả nợ: network');
      expect(screen.getByText('2002/HĐTD/9632203/GNN-01')).toBeTruthy();
    } finally {
      vi.mocked(api.fetchRepaymentSchedulesAPI).mockImplementation(async () => []);
    }
  });
});

describe('LoanPortfolioView — mặc định đang vay, đổi khách tại chỗ', () => {
  it('mặc định chỉ hiện GNN đang vay; bấm "Tất cả" mới hiện khoản đã tất toán', async () => {
    const api = await import('../../lib/api');
    vi.mocked(api.fetchContractsByCustomerAPI).mockImplementation(async () => [
      ...danhSachKunn,
      { ...kunn(1050, '2002/HĐTD/9632203/GNN-00', 200_000_000), IsSettled: true, CurrentBalance: 0 },
    ]);
    onTestFinished(() => { vi.mocked(api.fetchContractsByCustomerAPI).mockImplementation(async () => danhSachKunn); });
    dungLen(1);
    await screen.findByText('2002/HĐTD/9632203/GNN-01');
    expect(screen.queryByText('2002/HĐTD/9632203/GNN-00')).toBeNull();
    const toggle = screen.getByRole('button', { name: 'Đang vay' });
    expect(toggle.compareDocumentPosition(screen.getByRole('button', { name: 'Tất cả' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tất cả' }));
    expect(await screen.findByText('2002/HĐTD/9632203/GNN-00')).toBeTruthy();
  });

  it('đã chọn khách vẫn có ô chọn khách ngay đầu màn; chọn khách khác thì nạp khoản vay của khách đó', async () => {
    const api = await import('../../lib/api');
    const khach2 = { Id: 2, CifKh: '1112223', FullName: 'TRẦN THỊ BA' } as Customer;
    vi.mocked(api.fetchCustomersAPI).mockResolvedValue([khach, khach2]);
    vi.mocked(api.fetchContractsByCustomerAPI).mockImplementation(async (id: number) =>
      id === 2 ? [{ ...kunn(2001, 'BA/GNN-01', 50_000_000), CustomerId: 2, CreditContractId: null }] as LoanContract[] : danhSachKunn);
    dungLen(1);
    await screen.findByText('2002/HĐTD/9632203/GNN-01');
    const picker = screen.getByRole('combobox', { name: 'KH vay' }) as HTMLSelectElement;
    expect(picker.selectedOptions[0].textContent).toContain('NGÔ NHỊ ĐẠT');
    fireEvent.change(picker, { target: { value: '2' } });
    await screen.findByText('BA/GNN-01');
    expect(screen.queryByText('2002/HĐTD/9632203/GNN-01')).toBeNull();
    vi.mocked(api.fetchCustomersAPI).mockResolvedValue([khach]);
    vi.mocked(api.fetchContractsByCustomerAPI).mockImplementation(async () => danhSachKunn);
  });
});

describe('LoanPortfolioView — sửa lỗi P1 (#2, #3, #9, #10)', () => {
  it('#2: reset 5 ô nháp điều chỉnh lãi suất khi bấm Giải ngân KUNN mới', async () => {
    dungLen(1);
    fireEvent.click(await screen.findByText(danhSachKunn[0].ContractNumber!));
    const adjustment = (await screen.findByText(/THÊM ĐỢT ĐIỀU CHỈNH LÃI SUẤT MỚI/)).parentElement!;
    const dateInput = adjustment.querySelector('input[type="date"]') as HTMLInputElement;
    const baseInput = screen.getByPlaceholderText('9.2') as HTMLInputElement;
    const marginInput = screen.getByPlaceholderText('1.35') as HTMLInputElement;
    const penaltyInput = screen.getByPlaceholderText('0.5') as HTMLInputElement;
    const reasonInput = screen.getByPlaceholderText('Tăng LSCS T1/2027...') as HTMLInputElement;

    fireEvent.change(dateInput, { target: { value: '2026-07-01' } });
    fireEvent.change(baseInput, { target: { value: '10.5' } });
    fireEvent.change(marginInput, { target: { value: '2.5' } });
    fireEvent.change(penaltyInput, { target: { value: '0.5' } });
    fireEvent.change(reasonInput, { target: { value: 'Nháp chưa lưu' } });

    fireEvent.click(screen.getByRole('button', { name: 'Giải ngân KUNN mới' }));

    await waitFor(() => {
      expect((adjustment.querySelector('input[type="date"]') as HTMLInputElement).value).toBe('');
    });
    expect(baseInput.value).toBe('');
    expect(marginInput.value).toBe('');
    expect(penaltyInput.value).toBe('');
    expect(reasonInput.value).toBe('');
  });

  it('#3: khi hạn mức khả dụng = 0, không rơi về matchedHdtdAmount do toán tử ||', async () => {
    const api = await import('../../lib/api');
    const fullLoan = {
      ...kunn(1051, '2002/HĐTD/9632203/GNN-FULL', 3_000_000_000),
      LoanAmount: 3_000_000_000,
      CurrentBalance: 1_000_000_000,
      IsSettled: false,
      LoanMethod: 'Cho vay từng lần',
    };
    vi.mocked(api.fetchCreditContractsByCustomerAPI).mockResolvedValueOnce([
      { ...hdtd, LoanMethod: 'Cho vay từng lần', ContractAmount: 3_000_000_000 },
    ]);
    vi.mocked(api.fetchContractsByCustomerAPI).mockResolvedValueOnce([fullLoan]);
    dungLen(1);
    await screen.findByText('2002/HĐTD/9632203/GNN-FULL');
    await screen.findByRole('button', { name: /2002\/HĐTD\/9632203/ });
    fireEvent.click(screen.getByRole('button', { name: 'Giải ngân KUNN mới' }));
    const label = await screen.findByText('Hạn mức HMTD còn lại');
    const valueInput = label.parentElement!.querySelector('input') as HTMLInputElement;
    expect(valueInput.value).toBe('0 VNĐ');
  });

  it('#9: sửa đồng thời ngày trả nợ và gốc mỗi kỳ trên GNN đã thu thì chặn lưu trước khi gọi saveContractAPI', async () => {
    const api = await import('../../lib/api');
    const loan = {
      ...danhSachKunn[0],
      CollateralId: 27,
      LoanAmount: 500_100_000,
      CurrentBalance: 400_100_000,
      LoanMethod: 'Cho vay từng lần',
      PrincipalRepaymentMethod: 'Trả đều hàng tháng',
      RepaymentStartDate: '2026-05-09',
      PrincipalRepaymentStartDate: null,
      MonthlyPrincipalAmount: 100_000_000,
    };
    const paid = {
      Id: 201, ContractId: loan.Id, PeriodNumber: 1, DueDate: '2026-05-09',
      PrincipalAmount: 100_000_000, InterestAmount: 130_137, TotalAmount: 100_130_137,
      IsPaid: true, PaymentDate: '2026-05-09', ActualPaidPrincipal: 100_000_000, ActualPaidInterest: 130_137,
    } as RepaymentSchedule;
    const unpaid = {
      ...paid, Id: 202, PeriodNumber: 2, DueDate: '2026-06-09',
      IsPaid: false, PaymentDate: null, ActualPaidPrincipal: 0, ActualPaidInterest: 0,
    };
    vi.mocked(api.fetchCreditContractsByCustomerAPI).mockResolvedValueOnce([{ ...hdtd, LoanMethod: 'Cho vay từng lần' }]);
    vi.mocked(api.fetchContractsByCustomerAPI).mockResolvedValueOnce([loan]);
    vi.mocked(api.fetchRepaymentSchedulesAPI).mockResolvedValue([paid, unpaid]);
    onTestFinished(() => { vi.mocked(api.fetchRepaymentSchedulesAPI).mockResolvedValue([]); });
    vi.mocked(api.saveContractAPI).mockClear();

    dungLen(1);
    fireEvent.click(await screen.findByText(loan.ContractNumber!));

    const dateInput = await screen.findByDisplayValue('09/05/2026');
    fireEvent.change(dateInput, { target: { value: '15/06/2026' } });
    fireEvent.blur(dateInput);

    const monthlyInput = screen.getByDisplayValue('100.000.000');
    fireEvent.change(monthlyInput, { target: { value: '100100000' } });

    fireEvent.click(screen.getByRole('button', { name: 'CẬP NHẬT KUNN NÀY' }));
    expect(await screen.findByText(/đã ghi nhận thu/)).toBeTruthy();
    expect(api.saveContractAPI).not.toHaveBeenCalled();
  });

  it('#10: cho phép chuyển lãi suất ưu đãi của KUNN cũ về 0% và lưu InterestRate = 0', async () => {
    const api = await import('../../lib/api');
    const loan = {
      ...danhSachKunn[0],
      CollateralId: 27,
      PreferentialRate: 0.08,
      PreferentialPeriodMonths: 0,
      InterestRate: 0.08,
    };
    vi.mocked(api.fetchContractsByCustomerAPI).mockResolvedValueOnce([loan]);
    vi.mocked(api.saveContractAPI).mockClear().mockImplementationOnce(async payload => ({ ...loan, ...payload, Id: loan.Id }));

    dungLen(1);
    fireEvent.click(await screen.findByText(loan.ContractNumber!));
    const prefInput = (await screen.findByPlaceholderText('7.5')) as HTMLInputElement;
    expect(prefInput.value).toBe('8');
    fireEvent.change(prefInput, { target: { value: '0' } });

    fireEvent.click(screen.getByRole('button', { name: 'CẬP NHẬT KUNN NÀY' }));
    expect(await screen.findByText(`Đã cập nhật KUNN ${loan.ContractNumber}`)).toBeTruthy();
    expect(api.saveContractAPI).toHaveBeenCalledWith(expect.objectContaining({
      InterestRate: 0,
    }));
  });

  it('#7: sửa gốc/ngày bắt đầu trả gốc sau khi đã thu kỳ 1 thì tính lại lãi các kỳ chưa thu bị ảnh hưởng', async () => {
    const api = await import('../../lib/api');
    const loan = {
      ...danhSachKunn[0],
      CollateralId: 27,
      LoanMethod: 'Cho vay từng lần',
      LoanAmount: 300_000_000,
      CurrentBalance: 300_000_000,
      InterestRate: 0.1,
      PreferentialRate: 0.1,
      PreferentialPeriodMonths: 12,
      PrincipalRepaymentMethod: 'Trả đều hàng tháng',
      RepaymentStartDate: '2026-05-09',
      PrincipalRepaymentStartDate: '2026-06-09',
      KunnDueDate: '2026-09-09',
      MonthlyPrincipalAmount: 100_000_000,
    };
    const schedules: RepaymentSchedule[] = [
      {
        Id: 301, ContractId: loan.Id, PeriodNumber: 1, DueDate: '2026-05-09',
        PrincipalAmount: 0, InterestAmount: 82_192, TotalAmount: 82_192,
        IsPaid: true, PaymentDate: '2026-05-09', ActualPaidPrincipal: 0, ActualPaidInterest: 82_192,
      } as RepaymentSchedule,
      {
        Id: 302, ContractId: loan.Id, PeriodNumber: 2, DueDate: '2026-06-09',
        PrincipalAmount: 100_000_000, InterestAmount: 2_547_945, TotalAmount: 102_547_945,
        IsPaid: false, ActualPaidPrincipal: 0, ActualPaidInterest: 0,
      } as RepaymentSchedule,
      {
        Id: 303, ContractId: loan.Id, PeriodNumber: 3, DueDate: '2026-07-09',
        PrincipalAmount: 100_000_000, InterestAmount: 1_643_836, TotalAmount: 101_643_836,
        IsPaid: false, ActualPaidPrincipal: 0, ActualPaidInterest: 0,
      } as RepaymentSchedule,
      {
        Id: 304, ContractId: loan.Id, PeriodNumber: 4, DueDate: '2026-09-09',
        PrincipalAmount: 100_000_000, InterestAmount: 1_698_630, TotalAmount: 101_698_630,
        IsPaid: false, ActualPaidPrincipal: 0, ActualPaidInterest: 0,
      } as RepaymentSchedule,
    ];
    vi.mocked(api.fetchCreditContractsByCustomerAPI).mockResolvedValueOnce([{ ...hdtd, LoanMethod: 'Cho vay từng lần' }]);
    vi.mocked(api.fetchContractsByCustomerAPI).mockResolvedValueOnce([loan]);
    vi.mocked(api.fetchRepaymentSchedulesAPI).mockResolvedValue(schedules);
    onTestFinished(() => { vi.mocked(api.fetchRepaymentSchedulesAPI).mockResolvedValue([]); });
    vi.mocked(api.saveContractAPI).mockClear().mockImplementationOnce(async payload => ({ ...loan, ...payload, Id: loan.Id }));
    vi.mocked(api.saveKunnPrincipalPlanAPI).mockClear();
    vi.mocked(api.bulkSaveRepaymentSchedulesAPI).mockClear();

    dungLen(1);
    fireEvent.click(await screen.findByText(loan.ContractNumber!));
    const principalStart = await screen.findByLabelText('Ngày bắt đầu trả gốc');
    fireEvent.change(principalStart, { target: { value: '09/07/2026' } });
    fireEvent.blur(principalStart);

    fireEvent.click(screen.getByRole('button', { name: 'CẬP NHẬT KUNN NÀY' }));
    expect(await screen.findByText(`Đã cập nhật KUNN ${loan.ContractNumber}`)).toBeTruthy();

    expect(api.saveKunnPrincipalPlanAPI).toHaveBeenCalledTimes(1);
    expect(api.bulkSaveRepaymentSchedulesAPI).toHaveBeenCalledTimes(1);
    const repricedRows = vi.mocked(api.bulkSaveRepaymentSchedulesAPI).mock.calls[0][0];
    expect(repricedRows.some(r => r.Id === 303 && (r.InterestAmount ?? 0) > 1_643_836)).toBe(true);
  });
});

describe('LoanPortfolioView — sửa lỗi P2 (#11, #12, #18)', () => {
  it('#11: cho phép nhập và hiển thị biên độ âm (-0.5%) trong lịch sử điều chỉnh lãi suất', async () => {
    dungLen(1);
    fireEvent.click(await screen.findByText(danhSachKunn[0].ContractNumber!));

    const adjustment = (await screen.findByText(/THÊM ĐỢT ĐIỀU CHỈNH LÃI SUẤT MỚI/)).parentElement!;
    fireEvent.change(adjustment.querySelector('input[type="date"]')!, { target: { value: '2026-07-01' } });
    fireEvent.change(screen.getByPlaceholderText('9.2'), { target: { value: '9.2' } });
    fireEvent.change(screen.getByPlaceholderText('1.35'), { target: { value: '-0.5' } });
    fireEvent.click(screen.getByRole('button', { name: /Thêm đợt điều chỉnh LS này/ }));

    expect(await screen.findByText('-0.5%')).toBeTruthy();
    expect(screen.queryByText('+-0.5%')).toBeNull();
  });

  it('#12: cập nhật contracts list khi DebtGroup thay đổi trong handleAutoGenerateSchedule / handleRecalculateSchedule', async () => {
    const api = await import('../../lib/api');
    const { renderHook, act } = await import('@testing-library/react');
    const { useLoanPortfolioController } = await import('../../hooks/useLoanPortfolioController');
    const { ConfirmProvider } = await import('../../context/ConfirmContext');

    const overdueLoan = {
      ...danhSachKunn[0],
      DebtGroup: 1,
      DisbursementDate: '2020-01-01',
      RepaymentStartDate: '2020-02-01',
      KunnDueDate: '2020-05-01',
      KunnTenor: '4 tháng',
    };
    const overdueSchedules: RepaymentSchedule[] = [
      {
        Id: 401, ContractId: overdueLoan.Id, PeriodNumber: 1, DueDate: '2020-02-01',
        PrincipalAmount: 500_000_000, InterestAmount: 1_000_000, TotalAmount: 501_000_000,
        IsPaid: false,
      } as RepaymentSchedule,
    ];
    vi.mocked(api.fetchContractsByCustomerAPI).mockResolvedValueOnce([overdueLoan]);
    vi.mocked(api.fetchRepaymentSchedulesAPI).mockResolvedValue(overdueSchedules);
    onTestFinished(() => { vi.mocked(api.fetchRepaymentSchedulesAPI).mockResolvedValue([]); });
    vi.mocked(api.saveContractAPI).mockImplementation(async payload => ({ ...overdueLoan, ...payload, Id: overdueLoan.Id }));
    vi.mocked(api.bulkSaveRepaymentSchedulesAPI).mockResolvedValue();

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <MemoryRouter initialEntries={['/customers/1/loans']}>
        <ThemeProvider>
          <LanguageProvider>
            <ConfirmProvider>{children}</ConfirmProvider>
          </LanguageProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    const { result } = renderHook(() => useLoanPortfolioController(), { wrapper });
    await waitFor(() => expect(result.current.contracts).toHaveLength(1));

    await act(async () => {
      await result.current.handleSelectContract(overdueLoan);
    });
    await waitFor(() => expect(result.current.schedules).toHaveLength(1));

    await act(async () => {
      await result.current.handleRecalculateSchedule();
    });

    expect(result.current.selectedContract?.DebtGroup).toBe(5);
    expect(result.current.contracts.find(c => c.Id === overdueLoan.Id)?.DebtGroup).toBe(5);
  });

  it('#18: bỏ chọn KUNN trên tab Lịch trả nợ cập nhật rememberKunn(customerId, null), chuyển tab không mở lại KUNN cũ', async () => {
    const api = await import('../../lib/api');
    vi.mocked(api.fetchRepaymentSchedulesAPI).mockImplementation(async id => id === 1047 ? [{
      Id: 80, ContractId: 1047, PeriodNumber: 1, DueDate: '2026-06-15',
      PrincipalAmount: 10_000_000, InterestAmount: 500_000, IsPaid: false,
    } as RepaymentSchedule] : []);
    onTestFinished(() => { vi.mocked(api.fetchRepaymentSchedulesAPI).mockImplementation(async () => []); });

    render(
      <MemoryRouter initialEntries={['/customers/1/loans/1047/schedule']}>
        <ThemeProvider><LanguageProvider><Routes><Route element={<LoanWorkspaceLayout />}>
          <Route path="/customers/:customerId/credit-contracts" element={<div>HĐTD</div>} />
          <Route path="/customers/:customerId/loans" element={<LoanPortfolioView />} />
          <Route path="/customers/:customerId/loans/:kunnId/schedule" element={<LoanPortfolioView />} />
        </Route></Routes></LanguageProvider></ThemeProvider>
      </MemoryRouter>
    );

    expect(await screen.findByRole('cell', { name: '15/06/2026' })).toBeTruthy();
    const select = screen.getByRole<HTMLSelectElement>('combobox', { name: 'KUNN' });
    expect(select.value).toBe('1047');

    fireEvent.change(select, { target: { value: '' } });
    await waitFor(() => {
      expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'KUNN' }).value).toBe('');
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Hợp đồng tín dụng' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Lịch trả nợ KUNN' }));

    expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'KUNN' }).value).toBe('');
  });
});
