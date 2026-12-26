// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CardContract, Collateral, Customer, LoanContract, SavingsBook } from '../../types';
import { todayIso } from '../../lib/utils';

const mocks = vi.hoisted(() => ({
  selectedCustomerId: 1 as number | null,
  customers: [] as Customer[],
  cardContracts: [] as CardContract[],
  collaterals: [] as Collateral[],
  loanContracts: [] as LoanContract[],
  savingsBooks: [] as SavingsBook[],
  pledgeBundle: { loans: [], links: [], repayments: [] },
  saveCardContractAPI: vi.fn(),
  replaceCardSupplementaryHoldersAPI: vi.fn(),
  deleteCardContractAPI: vi.fn(),
}));

vi.mock('../../lib/api/customerClassificationApi', () => ({
  fetchCustomerClassificationAPI: async () => new Map([
    [55, { HasLoan: true, HasDeposit: true }],
    [999, { HasDeposit: true }],
  ]),
}));
vi.mock('../useSelectedCustomerId', () => ({
  useSelectedCustomerId: () => mocks.selectedCustomerId,
  useCustomerNavigate: () => vi.fn(),
}));

vi.mock('../../lib/api', () => ({
  fetchCustomersAPI: vi.fn(() => Promise.resolve(mocks.customers)),
  fetchCollateralsByCustomerAPI: vi.fn(() => Promise.resolve(mocks.collaterals)),
  fetchContractsByCustomerAPI: vi.fn(() => Promise.resolve(mocks.loanContracts)),
  fetchSavingsBooksByCustomerAPI: vi.fn(() => Promise.resolve(mocks.savingsBooks)),
  fetchPledgeLoanBundleByCustomerAPI: vi.fn(() => Promise.resolve(mocks.pledgeBundle)),
  fetchCardContractsByCustomerAPI: vi.fn(() => Promise.resolve(mocks.cardContracts)),
  fetchCardSupplementaryHoldersAPI: vi.fn(() => Promise.resolve([])),
  saveCardContractAPI: (...args: unknown[]) => mocks.saveCardContractAPI(...args),
  replaceCardSupplementaryHoldersAPI: (...args: unknown[]) => mocks.replaceCardSupplementaryHoldersAPI(...args),
  deleteCardContractAPI: (...args: unknown[]) => mocks.deleteCardContractAPI(...args),
}));

import { useCardContractController } from '../useCardContractController';

const TODAY = todayIso();

const baseCustomer: Customer = {
  Id: 1,
  CifKh: '123456',
  FullName: 'Nguyễn Văn A',
  MaritalStatus: 'Độc thân',
};

describe('useCardContractController — kiểm tra hạn mức TSBĐ và xóa CollateralId', () => {
  beforeEach(() => {
    mocks.selectedCustomerId = 1;
    mocks.customers = [baseCustomer];
    mocks.cardContracts = [];
    mocks.collaterals = [
      {
        Id: 7,
        CustomerId: 1,
        AssetCode: 'BDS-01',
        AssetType: 'Loại 1',
        AppraisedValue: 1_000_000_000,
        AppraisalDate: TODAY,
        AppraisalTenorMonths: 12,
      },
    ];
    mocks.loanContracts = [
      {
        Id: 100,
        CustomerId: 1,
        CollateralId: 7,
        ContractNumber: 'HD01/GNN-01',
        ContractType: 0,
        LoanMethod: 'Cho vay từng lần',
        CurrentBalance: 700_000_000,
        LoanAmount: 700_000_000,
        IsSettled: false,
      },
    ];
    mocks.savingsBooks = [
      {
        Id: 25,
        CustomerId: 1,
        BookNumber: 'STK-001',
        DepositType: 'tg_vnd',
        Currency: 'VND',
        ExchangeRate: null,
        Amount: 500_000_000,
        InterestRate: 5.5,
        OpenDate: TODAY,
        Tenor: 12,
        TenorUnit: 'thang',
        MaturityDate: null,
        InterestPaymentMethod: 'end_term',
        PaidInterest: 0,
        IsClosed: false,
        ClosedDate: null,
        ClosingInterest: null,
        MovedFromCollateralId: null,
        Note: null,
        CreatedAt: `${TODAY}T00:00:00Z`,
      },
    ];
    mocks.pledgeBundle = { loans: [], links: [], repayments: [] };
    mocks.saveCardContractAPI.mockReset();
    mocks.replaceCardSupplementaryHoldersAPI.mockReset();
    mocks.saveCardContractAPI.mockImplementation(async (payload: Partial<CardContract>) => ({
      ...payload,
      Id: 999,
    }));
    mocks.replaceCardSupplementaryHoldersAPI.mockResolvedValue([]);
  });

  it('xóa sạch fCollateralId khi đổi sang KHONG_TSBD và gửi CollateralId = null khi lưu', async () => {
    const { result } = renderHook(() => useCardContractController());
    await waitFor(() => expect(result.current.collaterals).toHaveLength(1));

    act(() => {
      result.current.resetForm();
      result.current.setFNumber('NAT/2026/001');
      result.current.toggleProduct('Vietbank Visa Luxury');
      result.current.setFLimit('50000000');
      result.current.setFCollateralKind('CO_TSBD');
      result.current.setFCollateralId(7);
    });
    expect(result.current.fCollateralId).toBe(7);

    act(() => {
      result.current.setFCollateralKind('KHONG_TSBD');
      result.current.setFPolicyKey('B6');
    });
    expect(result.current.fCollateralId).toBe('');

    await act(async () => {
      await result.current.save();
    });

    expect(mocks.saveCardContractAPI).toHaveBeenCalledTimes(1);
    expect(mocks.saveCardContractAPI).toHaveBeenCalledWith(
      expect.objectContaining({
        CollateralKind: 'KHONG_TSBD',
        CollateralId: null,
      })
    );
  });

  it('TH2: chặn lưu hợp đồng thẻ CO_TSBD khi vượt phần còn trống của cụm TSBĐ và cho lưu khi trong hạn mức', async () => {
    const { result } = renderHook(() => useCardContractController());
    await waitFor(() => expect(result.current.collaterals).toHaveLength(1));

    act(() => {
      result.current.resetForm();
      result.current.setFNumber('NAT/2026/002');
      result.current.toggleProduct('Vietbank Visa Luxury');
      result.current.setFCollateralKind('CO_TSBD');
      result.current.setFPolicyKey('A2');
      result.current.setFCollateralId(7);
      result.current.setFLimit('200000000');
    });

    await act(async () => {
      await result.current.save();
    });

    expect(mocks.saveCardContractAPI).not.toHaveBeenCalled();
    expect(result.current.notification?.type).toBe('error');
    expect(result.current.notification?.message).toContain('cụm TSBĐ');

    act(() => {
      result.current.setFLimit('100000000');
    });

    await act(async () => {
      await result.current.save();
    });

    expect(mocks.saveCardContractAPI).toHaveBeenCalledTimes(1);
    expect(mocks.saveCardContractAPI).toHaveBeenCalledWith(
      expect.objectContaining({
        CollateralKind: 'CO_TSBD',
        CollateralId: 7,
        GrantedLimit: 100_000_000,
      })
    );
  });

  it('TH3: chặn lưu thẻ TIEN_GUI vượt 90% SavingsBook và lưu với CollateralId = null để không vỡ FK', async () => {
    const { result } = renderHook(() => useCardContractController());
    await waitFor(() => expect(result.current.savingsBooks).toHaveLength(1));

    act(() => {
      result.current.resetForm();
      result.current.setFNumber('NAT/2026/003');
      result.current.toggleProduct('Vietbank Visa Luxury');
      result.current.setFCollateralKind('TIEN_GUI');
      result.current.setFPolicyKey('A1');
      result.current.setFSavingsBookId(25);
      result.current.setFLimit('460000000');
    });

    await act(async () => {
      await result.current.save();
    });

    expect(mocks.saveCardContractAPI).not.toHaveBeenCalled();
    expect(result.current.notification?.type).toBe('error');
    expect(result.current.notification?.message).toContain('90%');

    act(() => {
      result.current.setFLimit('450000000');
    });

    await act(async () => {
      await result.current.save();
    });

    expect(mocks.saveCardContractAPI).toHaveBeenCalledTimes(1);
    expect(mocks.saveCardContractAPI).toHaveBeenCalledWith(
      expect.objectContaining({
        CollateralKind: 'TIEN_GUI',
        CollateralId: null,
        GrantedLimit: 450_000_000,
      })
    );
  });
});
