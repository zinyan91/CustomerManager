// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, act, cleanup } from '@testing-library/react';
import type { Collateral, CreditContract, Customer } from '../../types';

const mocks = vi.hoisted(() => ({
  fetchCollateralsStrict: vi.fn(),
  fetchCustomersStrict: vi.fn(),
  fetchContractsStrict: vi.fn(),
  fetchAllCreditContracts: vi.fn(),
  fetchMortgageContracts: vi.fn(),
  fetchCustomerClassification: vi.fn(),
  saveCollateral: vi.fn(),
  deleteCollateral: vi.fn(),
  navigate: vi.fn(),
  confirm: vi.fn(),
}));

vi.mock('react-router', () => ({
  useLocation: () => ({ key: 'k1', state: null, pathname: '/collaterals', search: '' }),
  useNavigate: () => mocks.navigate,
}));

vi.mock('../../lib/archiveAppraisalTransfer', () => ({
  receiveCrmAppraisal: () => () => {},
}));

vi.mock('../useSelectedCustomerId', () => ({
  useSelectedCustomerId: () => null,
}));

vi.mock('../../context/ConfirmContext', () => ({
  useConfirm: () => mocks.confirm,
}));

vi.mock('../../lib/api/customerClassificationApi', () => ({
  fetchCustomerClassificationAPI: mocks.fetchCustomerClassification,
}));

vi.mock('../../lib/api', () => ({
  fetchCollateralsStrictAPI: mocks.fetchCollateralsStrict,
  fetchCustomersStrictAPI: mocks.fetchCustomersStrict,
  fetchContractsStrictAPI: mocks.fetchContractsStrict,
  fetchAllCreditContractsAPI: mocks.fetchAllCreditContracts,
  fetchMortgageContractsAPI: mocks.fetchMortgageContracts,
  saveCollateralAPI: mocks.saveCollateral,
  deleteCollateralAPI: mocks.deleteCollateral,
}));

import { useCollateralController } from '../useCollateralController';

const CUST: Customer = { Id: 1, CifKh: '001', FullName: 'Nguyễn Văn A', MaritalStatus: '' };
const COL: Collateral = {
  Id: 10,
  CustomerId: 1,
  AssetCode: 'GCN-01',
  AssetType: 'Loại 1',
  Address: 'Xã Cũ, Huyện Cũ',
  NewAddress: 'Phường Bình Minh Mới',
  AppraisedValue: 1_000_000_000,
  LtvPercent: 80,
  AppraisalDate: '2026-03-01',
  AppraisalTenorMonths: 12,
  AppraisalExpiryDate: '2024-01-01',
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchCollateralsStrict.mockResolvedValue([COL]);
  mocks.fetchCustomersStrict.mockResolvedValue([CUST]);
  mocks.fetchContractsStrict.mockResolvedValue([]);
  mocks.fetchAllCreditContracts.mockResolvedValue([]);
  mocks.fetchMortgageContracts.mockResolvedValue([]);
  mocks.fetchCustomerClassification.mockResolvedValue(new Map([[1, { HasLoan: true, HasDeposit: false, HasPledge: false }]]));
});

afterEach(cleanup);

describe('useCollateralController — Med 1 & Med 5', () => {
  it('báo loadError khi fetchCollateralsStrictAPI ném lỗi thay vì hiển thị danh sách rỗng', async () => {
    mocks.fetchCollateralsStrict.mockRejectedValue(new Error('Lỗi RLS Collaterals'));

    const { result } = renderHook(() => useCollateralController());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.loadError).toBe('Lỗi RLS Collaterals');
  });

  it('khi fetchContractsStrictAPI ném lỗi, không báo nhầm TSĐB thuộc HĐTD hết hạn là đã tất toán', async () => {
    const expiredCc: CreditContract = {
      Id: 5,
      CustomerId: 1,
      HdtdNumber: 'HD-05',
      CollateralIds: '10',
      IsClosed: false,
      ContractEndDate: '2024-01-01',
    };
    mocks.fetchAllCreditContracts.mockResolvedValue([expiredCc]);
    mocks.fetchContractsStrict.mockRejectedValue(new Error('Lỗi tải khoản vay'));

    const { result } = renderHook(() => useCollateralController());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.notification?.type).toBe('error');
    expect(result.current.notification?.message).toContain('Lỗi tải khoản vay');
    expect(result.current.statusOf(COL)).not.toBe('released');
    expect(result.current.filteredCollaterals.map(c => c.Id)).toEqual([10]);
  });

  it('tìm kiếm TSĐB khớp theo NewAddress và ưu tiên appraisalExpiryDate khi chọn dòng', async () => {
    const { result } = renderHook(() => useCollateralController());

    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => result.current.setSearchText('bình minh mới'));
    expect(result.current.filteredCollaterals.map(c => c.Id)).toEqual([10]);

    act(() => result.current.handleSelectRow(COL));
    expect(result.current.inputAppraisalExpiryDate).toBe('01/03/2027');
  });
});
