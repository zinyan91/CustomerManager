// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCustomerPortfolio } from '../useCustomerPortfolio';
import type { CreditContract, Customer, LoanContract, RepaymentSchedule } from '../../types';

vi.mock('../../lib/api/customerClassificationApi', () => ({
  fetchCustomerClassificationAPI: async () => new Map([[1, { HasLoan: true }]]),
}));

const state = vi.hoisted(() => ({
  customers: vi.fn(), loans: vi.fn(), credits: vi.fn(), schedules: vi.fn(),
}));
vi.mock('../../lib/api', () => ({
  fetchCustomersAPI: state.customers, fetchContractsByCustomerAPI: state.loans,
  fetchCreditContractsByCustomerAPI: state.credits, fetchRepaymentSchedulesAPI: state.schedules,
  fetchCollateralsByCustomerAPI: async () => [], fetchCardContractsByCustomerAPI: async () => [],
}));
const customer = { Id: 1, CifKh: '001', FullName: 'Khách hàng thử' } as Customer;
const loan = (id: number) => ({ Id: id, CustomerId: 1, ContractNumber: `KUNN-${id}`, LoanAmount: 1000, InterestRate: 0.1 }) as LoanContract;
const deferred = () => {
  let resolve!: (rows: RepaymentSchedule[]) => void;
  const promise = new Promise<RepaymentSchedule[]>(done => { resolve = done; });
  return { promise, resolve };
};
function mount() {
  const notify = vi.fn();
  return { ...renderHook(() => useCustomerPortfolio({
    selectedCustomerId: null, setSelectedCustomerId: vi.fn(), onNotify: notify,
    onCustomerChanged: vi.fn(), onContractOpened: vi.fn(), onContractClosed: vi.fn(),
  })), notify };
}
beforeEach(() => {
  vi.clearAllMocks();
  state.customers.mockResolvedValue([customer]);
  state.loans.mockResolvedValue([loan(1)]);
  state.credits.mockResolvedValue([{ Id: 10, CustomerId: 1, HdtdNumber: 'HDTD-UNRELATED' } as CreditContract]);
  state.schedules.mockResolvedValue([]);
});
afterEach(cleanup);
describe('portfolio retrieval', () => {
  it('không tìm khách chỉ có tiền gửi từ tên, CIF hoặc số HĐTD', async () => {
    const depositOnly = { Id: 2, CifKh: '002', FullName: 'Khách chỉ gửi' };
    state.customers.mockImplementation(async (filter?: { cif?: string }) => filter?.cif ? [depositOnly] : [depositOnly, customer]);
    const { result, notify } = mount();
    await waitFor(() => expect(result.current.directory.options).toHaveLength(1));
    state.loans.mockResolvedValue([]);
    act(() => {
      result.current.setSearchCif('002');
      result.current.setSearchContract('HDTD-002');
    });
    await act(() => result.current.search({ preventDefault() {} } as React.FormEvent));
    expect(result.current.foundCustomer).toBeNull();
    expect(state.credits).not.toHaveBeenCalledWith(2);
    expect(state.loans).not.toHaveBeenCalledWith(2);
    expect(notify).toHaveBeenCalledWith('error', 'Không tìm thấy khách hàng phù hợp.');
  });
  it('finds a customer through the real HĐTD number when KUNN numbering is different', async () => {
    const { result } = mount();
    await waitFor(() => expect(result.current.directory.options).toHaveLength(1));
    act(() => result.current.setSearchContract('HDTD-UNRELATED'));
    await act(() => result.current.search({ preventDefault() {} } as React.FormEvent));
    expect(result.current.foundCustomer?.Id).toBe(1);
    expect(result.current.contracts[0].ContractNumber).toBe('KUNN-1');
  });
  it('ignores an earlier schedule request when another KUNN is selected', async () => {
    const { result } = mount();
    await waitFor(() => expect(result.current.allCustomers).toHaveLength(1));
    const first = deferred(), second = deferred();
    state.schedules.mockImplementation((id: number) => id === 1 ? first.promise : second.promise);
    let pendingFirst!: Promise<void>, pendingSecond!: Promise<void>;
    act(() => { pendingFirst = result.current.openContract(loan(1)); });
    act(() => { pendingSecond = result.current.openContract(loan(2)); });
    await act(async () => { second.resolve([{ Id: 2, ContractId: 2, PeriodNumber: 1, DueDate: '2026-01-01', IsPaid: false } as RepaymentSchedule]); await pendingSecond; });
    await act(async () => { first.resolve([{ Id: 1, ContractId: 1, PeriodNumber: 1, DueDate: '2026-01-01', IsPaid: false } as RepaymentSchedule]); await pendingFirst; });
    expect(result.current.selectedContract?.Id).toBe(2);
    expect(result.current.schedules.map(row => row.Id)).toEqual([2]);
  });
  it('mở lại lịch đã cập nhật và giữ số phải thu của kỳ đầu chỉ có lãi', async () => {
    const contract = {
      ...loan(1), LoanAmount: 120_000_000, DisbursementDate: '2024-07-30',
      InterestRate: 0.073, PrincipalRepaymentMethod: 'Trả đều hàng tháng',
    };
    const first = {
      Id: 1, ContractId: 1, PeriodNumber: 1, DueDate: '2024-07-31',
      PrincipalAmount: 0, InterestAmount: 24_000, TotalAmount: 24_000,
      IsPaid: true, PaymentDate: '2024-07-31', ActualPaidPrincipal: 0, ActualPaidInterest: 24_000,
    } as RepaymentSchedule;
    const saved = [first, {
      ...first, Id: 2, PeriodNumber: 2, DueDate: '2024-08-31', PaymentDate: null,
      PrincipalAmount: 120_000_000, InterestAmount: 744_000, TotalAmount: 120_744_000,
      IsPaid: false, ActualPaidInterest: 0,
    }];
    state.schedules.mockResolvedValue(saved);
    const { result } = mount();
    await act(() => result.current.openContract(contract));
    expect(result.current.schedules).toEqual(saved);
    expect(result.current.allSchedulesMap[1]).toEqual(saved);
  });
  it('shows a KUNN list loading error instead of an empty list', async () => {
    state.loans.mockRejectedValue(new Error('Không nạp được danh sách KUNN: permission denied'));
    const { result, notify } = mount();
    await act(() => result.current.pickCustomer(customer));
    expect(result.current.loadError).toBe('Không nạp được danh sách KUNN: permission denied');
    expect(result.current.contracts).toEqual([]);
    expect(notify).toHaveBeenCalledWith('error', 'Không nạp được danh sách KUNN: permission denied');
  });
  it('shows an HĐTD loading error instead of an empty list', async () => {
    state.credits.mockRejectedValue(new Error('Không nạp được danh sách HĐTD: timeout'));
    const { result } = mount();
    await act(() => result.current.pickCustomer(customer));
    await waitFor(() => expect(result.current.loadError).toBe('Không nạp được danh sách HĐTD: timeout'));
  });
  it('leaves a KUNN whose schedule failed to load as not loaded, never as an empty schedule', async () => {
    state.loans.mockResolvedValue([loan(1), loan(2)]);
    state.schedules.mockImplementation(async (id: number) => {
      if (id === 2) throw new Error('Không nạp được lịch trả nợ: network');
      return [{ Id: 9, ContractId: 1, PeriodNumber: 1, DueDate: '2026-01-01', IsPaid: false } as RepaymentSchedule];
    });
    const { result } = mount();
    await act(() => result.current.pickCustomer(customer));
    await waitFor(() => expect(result.current.schedulesLoadError).toBe('Chưa nạp được lịch trả nợ của KUNN-2: Không nạp được lịch trả nợ: network'));
    expect(result.current.allSchedulesMap[1]).toHaveLength(1);
    expect(result.current.allSchedulesMap[2]).toBeUndefined();
  });
  it('keeps a schedule loading error separate from an empty result', async () => {
    const { result } = mount();
    state.schedules.mockRejectedValue(new Error('Không nạp được kỳ thu'));
    await act(() => result.current.openContract(loan(1)));
    expect(result.current.scheduleError).toBe('Không nạp được kỳ thu');
    expect(result.current.scheduleLoading).toBe(false);
  });
});
