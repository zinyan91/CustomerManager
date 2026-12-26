// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  selectedCustomerId: null as number | null,
  fetchCustomersStrict: vi.fn(),
  fetchMortgageContracts: vi.fn(),
  fetchCollateralsByCustomer: vi.fn(),
  fetchCreditContractsByCustomer: vi.fn(),
  saveMortgageContract: vi.fn(),
  deleteMortgageContract: vi.fn(),
  creditCustomerOptions: vi.fn(),
  confirm: vi.fn(),
  navigateCustomer: vi.fn(),
}));

vi.mock('../useSelectedCustomerId', () => ({
  useSelectedCustomerId: () => mocks.selectedCustomerId,
  useCustomerNavigate: () => mocks.navigateCustomer,
}));

vi.mock('../../context/ConfirmContext', () => ({
  useConfirm: () => mocks.confirm,
}));

vi.mock('../../lib/api/creditCustomers', () => ({
  creditCustomerOptions: mocks.creditCustomerOptions,
}));

vi.mock('../../lib/api', () => ({
  fetchCustomersStrictAPI: mocks.fetchCustomersStrict,
  fetchMortgageContractsAPI: mocks.fetchMortgageContracts,
  fetchCollateralsByCustomerAPI: mocks.fetchCollateralsByCustomer,
  fetchCreditContractsByCustomerAPI: mocks.fetchCreditContractsByCustomer,
  saveMortgageContractAPI: mocks.saveMortgageContract,
  deleteMortgageContractAPI: mocks.deleteMortgageContract,
  MortgageLinkSaveError: class extends Error {
    mortgageId: number;
    constructor(msg: string, id: number) { super(msg); this.mortgageId = id; }
  },
}));

import { useMortgageContractController } from '../useMortgageContractController';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.selectedCustomerId = null;
  mocks.fetchCustomersStrict.mockResolvedValue([]);
  mocks.creditCustomerOptions.mockImplementation(async (list: unknown[]) => list);
  mocks.fetchMortgageContracts.mockResolvedValue([]);
  mocks.fetchCollateralsByCustomer.mockResolvedValue([]);
  mocks.fetchCreditContractsByCustomer.mockResolvedValue([]);
});

afterEach(cleanup);

describe('useMortgageContractController — Med 1 strict API', () => {
  it('hiển thị thông báo lỗi khi fetchCustomersStrictAPI thất bại', async () => {
    mocks.fetchCustomersStrict.mockRejectedValue(new Error('Lỗi tải KH'));

    const { result } = renderHook(() => useMortgageContractController());

    await waitFor(() => expect(result.current.notification?.type).toBe('error'));
    expect(result.current.notification?.message).toContain('Lỗi tải KH');
  });

  it('gọi fetchCollateralsByCustomerAPI ở chế độ strict = true và báo lỗi khi thất bại', async () => {
    mocks.selectedCustomerId = 7;
    mocks.fetchCollateralsByCustomer.mockRejectedValue(new Error('Lỗi tải TSĐB khách 7'));

    const { result } = renderHook(() => useMortgageContractController());

    await waitFor(() => expect(result.current.notification?.type).toBe('error'));
    expect(result.current.loading).toBe(false);
    expect(mocks.fetchCollateralsByCustomer).toHaveBeenCalledWith(7, true);
    expect(result.current.notification?.message).toContain('Lỗi tải TSĐB khách 7');
  });
});
