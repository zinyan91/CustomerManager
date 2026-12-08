import { describe, it, expect, vi, beforeEach } from 'vitest';

const loi = new Error('mat ket noi');

vi.mock('../../api/customerApi', () => ({
  fetchCustomersAPI: vi.fn(async () => []),
  fetchCustomersStrictAPI: vi.fn(async () => { throw loi; }),
}));
vi.mock('../../api/loanContractApi', () => ({
  fetchContractsAPI: vi.fn(async () => []),
  fetchContractsStrictAPI: vi.fn(async () => { throw loi; }),
  fetchOutstandingSchedulesAPI: vi.fn(async () => []),
  fetchPaidPrincipalForContractsAPI: vi.fn(async () => ({})),
  fetchOutstandingScheduleDetailsAPI: vi.fn(async () => []),
  fetchPaidPrincipalMapAPI: vi.fn(async () => ({})),
}));
vi.mock('../../api/creditContractApi', () => ({
  fetchAllCreditContractsAPI: vi.fn(async () => []),
}));
vi.mock('../../api/pledgeLoanApi', () => ({
  fetchAllPledgeLoanBundlesAPI: vi.fn(async () => ({ loans: [], links: [], repayments: [], books: [] })),
}));
vi.mock('../../api/collateralApi', () => ({
  fetchCollateralsAPI: vi.fn(async () => []),
  fetchCollateralsStrictAPI: vi.fn(async () => { throw loi; }),
}));
vi.mock('../../api/customerClassificationApi', () => ({
  fetchCustomerClassificationAPI: vi.fn(),
}));
vi.mock('../../api/mortgageContractApi', () => ({
  fetchMortgageContractsAPI: vi.fn(),
}));

import { loadCollateralRows, loadCreditRows, loadDueRows, loadKunnRows, loadPortfolioParams } from '../loaders';
import { loadAlertSnapshot } from '../alertLoader';
import { fetchCustomersStrictAPI } from '../../api/customerApi';
import { fetchCollateralsStrictAPI } from '../../api/collateralApi';
import { fetchContractsStrictAPI } from '../../api/loanContractApi';
import { fetchCustomerClassificationAPI } from '../../api/customerClassificationApi';
import { fetchMortgageContractsAPI } from '../../api/mortgageContractApi';

const CTX = { todayIso: '2026-09-23' };

describe('C1: tang nap khong duoc bien loi mang thanh bao cao rong', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}));

  it('moi ham nap deu nem loi khi API loi, de gatherSheets bao ten bao cao hong', async () => {
    await expect(loadPortfolioParams()).rejects.toThrow('mat ket noi');
    await expect(loadDueRows(CTX)).rejects.toThrow('mat ket noi');
    await expect(loadKunnRows(CTX)).rejects.toThrow('mat ket noi');
    await expect(loadCreditRows(CTX)).rejects.toThrow('mat ket noi');
    await expect(loadCollateralRows()).rejects.toThrow('mat ket noi');
    await expect(loadAlertSnapshot(CTX.todayIso)).rejects.toThrow('mat ket noi');
  });
});

it('nạp hợp đồng thế chấp và phân loại khách còn hoạt động cho cảnh báo cả phòng', async () => {
  const customer = { Id: 1, FullName: 'Khách A', CifKh: '001', MaritalStatus: '' };
  vi.mocked(fetchCustomersStrictAPI).mockResolvedValueOnce([
    customer, { ...customer, Id: 2, ArchivedAt: '2026-01-01' },
  ]);
  vi.mocked(fetchContractsStrictAPI).mockResolvedValueOnce([]);
  vi.mocked(fetchCollateralsStrictAPI).mockResolvedValueOnce([]);
  vi.mocked(fetchMortgageContractsAPI).mockResolvedValueOnce([]);
  vi.mocked(fetchCustomerClassificationAPI).mockResolvedValueOnce(new Map([
    [1, { CustomerId: 1, HasLoan: false, HasDeposit: true, HasPledge: false, DebtGroup: null, DebtPeriod: null }],
  ]));
  const scope = { kind: 'all' } as const;

  const snapshot = await loadAlertSnapshot(CTX.todayIso, scope);

  expect(fetchMortgageContractsAPI).toHaveBeenCalledWith(undefined, scope);
  expect(fetchCustomerClassificationAPI).toHaveBeenCalledWith([1]);
  expect(snapshot.departmentAppraisal).toEqual({ mortgages: [], depositOnlyIds: new Set([1]) });
});
