import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CreditContract, LoanContract } from '../../../types';

const mocks = vi.hoisted(() => ({
  fetchCustomersStrict: vi.fn(),
  fetchContractsStrict: vi.fn(),
  fetchCollateralsStrict: vi.fn(),
  fetchAllCreditContracts: vi.fn(),
  fetchAllPledgeLoanBundles: vi.fn(),
  fetchOutstandingSchedules: vi.fn(),
  fetchPaidPrincipalForContracts: vi.fn(),
  fetchMortgageContracts: vi.fn(),
  fetchCustomerClassification: vi.fn(),
  fetchLoanTrackingPeriods: vi.fn(),
  fetchLoanTrackingRowsWithKunn: vi.fn(),
}));

vi.mock('../../api/customerApi', () => ({ fetchCustomersStrictAPI: mocks.fetchCustomersStrict }));
vi.mock('../../api/collateralApi', () => ({ fetchCollateralsStrictAPI: mocks.fetchCollateralsStrict }));
vi.mock('../../api/creditContractApi', () => ({ fetchAllCreditContractsAPI: mocks.fetchAllCreditContracts }));
vi.mock('../../api/loanContractApi', () => ({
  fetchContractsStrictAPI: mocks.fetchContractsStrict,
  fetchOutstandingSchedulesAPI: mocks.fetchOutstandingSchedules,
  fetchPaidPrincipalForContractsAPI: mocks.fetchPaidPrincipalForContracts,
}));
vi.mock('../../api/pledgeLoanApi', () => ({ fetchAllPledgeLoanBundlesAPI: mocks.fetchAllPledgeLoanBundles }));
vi.mock('../../api/mortgageContractApi', () => ({ fetchMortgageContractsAPI: mocks.fetchMortgageContracts }));
vi.mock('../../api/customerClassificationApi', () => ({ fetchCustomerClassificationAPI: mocks.fetchCustomerClassification }));
vi.mock('../../api/loanTrackingApi', () => ({
  fetchLoanTrackingPeriods: mocks.fetchLoanTrackingPeriods,
  fetchLoanTrackingRowsWithKunn: mocks.fetchLoanTrackingRowsWithKunn,
}));

import { loadAlertSnapshot } from '../alertLoader';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchCustomersStrict.mockResolvedValue([{ Id: 1, CifKh: '001', FullName: 'Nguyễn A', MaritalStatus: '' }]);
  mocks.fetchCollateralsStrict.mockResolvedValue([]);
  mocks.fetchAllPledgeLoanBundles.mockResolvedValue({ loans: [], links: [], repayments: [], books: [] });
  mocks.fetchOutstandingSchedules.mockResolvedValue([]);
  mocks.fetchPaidPrincipalForContracts.mockResolvedValue({});
  mocks.fetchMortgageContracts.mockResolvedValue([]);
  mocks.fetchCustomerClassification.mockResolvedValue(new Map());
});

describe('Med 2 & Med 14 — loadAlertSnapshot', () => {
  it('bỏ qua KUNN thuộc HĐTD đã đóng khi nạp lịch trả nợ và gốc đã thu', async () => {
    const creditContracts: CreditContract[] = [
      { Id: 10, CustomerId: 1, HdtdNumber: 'HD-DONG', IsClosed: true },
      { Id: 11, CustomerId: 1, HdtdNumber: 'HD-MO', IsClosed: false },
    ];
    const contracts: LoanContract[] = [
      { Id: 1, CustomerId: 1, CreditContractId: 10, ContractNumber: 'HD-DONG/GNN-01', ContractType: 0, IsSettled: false },
      { Id: 2, CustomerId: 1, CreditContractId: 11, ContractNumber: 'HD-MO/GNN-01', ContractType: 0, IsSettled: false },
      { Id: 3, CustomerId: 1, CreditContractId: 11, ContractNumber: 'HD-MO/GNN-02', ContractType: 0, IsSettled: true },
    ];
    mocks.fetchAllCreditContracts.mockResolvedValue(creditContracts);
    mocks.fetchContractsStrict.mockResolvedValue(contracts);

    await loadAlertSnapshot('2026-10-20');

    expect(mocks.fetchOutstandingSchedules).toHaveBeenCalledWith([2], expect.any(String));
    expect(mocks.fetchPaidPrincipalForContracts).toHaveBeenCalledWith([2]);
  });

  it('lỗi bảng LoanTracking không làm hỏng toàn bộ loadAlertSnapshot', async () => {
    mocks.fetchAllCreditContracts.mockResolvedValue([]);
    mocks.fetchContractsStrict.mockResolvedValue([]);
    mocks.fetchLoanTrackingPeriods.mockRejectedValue(new Error('RLS chặn LoanTrackingReports'));

    const snap = await loadAlertSnapshot('2026-10-20', undefined, true);

    expect(snap.customers).toHaveLength(1);
    expect(snap.trackingRows).toBeUndefined();
    expect(snap.trackingError).toBe('RLS chặn LoanTrackingReports');
  });
});
