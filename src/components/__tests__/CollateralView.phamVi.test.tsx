// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';

const classification = vi.hoisted(() => vi.fn(async () => new Map([
  [55, { HasLoan: true, HasDeposit: false }],
  [77, { HasLoan: true, HasDeposit: true }],
  [88, { HasLoan: false, HasDeposit: true }],
  [100, { HasLoan: false, HasDeposit: true }],
])));
vi.mock('../../lib/api/customerClassificationApi', () => ({ fetchCustomerClassificationAPI: classification }));

vi.mock('../../lib/api', () => {
  const fetchContracts = async () => [{ Id: 1, CustomerId: 55, CollateralId: 100, IsSettled: false }];
  const fetchCollaterals = async () => ([
    { Id: 1, CustomerId: 55, AssetCode: 'TS-55', AssetType: 'BĐS - Loại 1', AppraisedValue: 1_000_000_000, LtvPercent: 80 },
    { Id: 2, CustomerId: 77, AssetCode: 'TS-77', AssetType: 'BĐS - Loại 1', AppraisedValue: 2_000_000_000, LtvPercent: 80 },
    { Id: 88, CustomerId: 88, AssetCode: 'TS-88', AppraisedValue: 3_000_000_000 },
    { Id: 100, CustomerId: 100, AssetCode: 'TS-100', AppraisedValue: 4_000_000_000 },
  ]);
  const fetchCustomers = async () => ([
    { Id: 55, FullName: 'Trần Thị B', CifKh: '900055' },
    { Id: 77, FullName: 'Lê Văn C', CifKh: '900077' },
    { Id: 88, FullName: 'Chỉ gửi tiền', CifKh: '900088' },
    { Id: 99, FullName: 'Đang lập hồ sơ tín dụng', CifKh: '900099' },
    { Id: 100, FullName: 'Chủ tài sản của khoản vay', CifKh: '900100' },
  ]);
  return {
    fetchMortgageContractsAPI: async () => [],
    fetchContractsAPI: fetchContracts,
    fetchContractsStrictAPI: fetchContracts,
    fetchAllCreditContractsAPI: async () => [],
    fetchCollateralsAPI: fetchCollaterals,
    fetchCollateralsStrictAPI: fetchCollaterals,
    fetchCustomersAPI: fetchCustomers,
    fetchCustomersStrictAPI: fetchCustomers,
    saveCollateralAPI: async () => ({}),
    deleteCollateralAPI: async () => {},
  };
});

import { useCollateralController } from '../../hooks/useCollateralController';
import { CollateralView } from '../views/CollateralView';

function Probe() {
  const { filteredCollaterals, formCustomers, inputCustomerId, totalCollateralVal, loadError, loading } = useCollateralController();
  if (loadError) return <p role="alert">{loadError}</p>;
  if (loading) return null;
  return <>
    <span data-testid="ma">{filteredCollaterals.map(c => c.AssetCode).join(',')}</span>
    <span data-testid="kh">{formCustomers.map(c => c.Id).join(',')}</span>
    <span data-testid="chon">{inputCustomerId}</span>
    <span data-testid="tong">{totalCollateralVal}</span>
  </>;
}

function dungLenO(duongDan: string, view = <Probe />) {
  return render(
    <MemoryRouter initialEntries={[duongDan]}>
      <Routes>
        <Route path="/collaterals" element={view} />
        <Route path="/customers/:customerId/collaterals" element={view} />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(cleanup);

describe('CollateralView theo phạm vi khách', () => {
  it('loại khách chỉ gửi ở bộ chọn và tài sản khỏi bảng, giữ tài sản đang bảo đảm khoản vay', async () => {
    dungLenO('/collaterals');
    expect((await screen.findByTestId('ma')).textContent).toBe('TS-55,TS-77,TS-100');
    expect(screen.getByTestId('kh').textContent).toBe('55,77,99');
    expect(screen.getByTestId('tong').textContent).toBe('7000000000');
  });

  it('mở theo CIF chỉ có tiền gửi không tự chọn khách đó và không hiện tài sản rời', async () => {
    dungLenO('/customers/88/collaterals');
    expect((await screen.findByTestId('ma')).textContent).toBe('');
    expect(screen.getByTestId('chon').textContent).toBe('');
  });

  it('hiện nguyên lỗi khi không lấy được phân loại khách hàng', async () => {
    classification.mockRejectedValueOnce(new Error('Không tải được phân loại'));
    dungLenO('/collaterals');
    expect((await screen.findByRole('alert')).textContent).toBe('Không tải được phân loại');
  });

  it('đường lồng chỉ hiện tài sản của khách đó', async () => {
    dungLenO('/customers/55/collaterals');
    await waitFor(() => expect(screen.getByTestId('ma').textContent).toBe('TS-55'));
  });

  it('form Định giá TSBĐ không cho chọn khách chỉ có tiền gửi', async () => {
    dungLenO('/collaterals', <CollateralView />);
    expect(await screen.findByRole('option', { name: /Lê Văn C/ })).toBeTruthy();
    expect(screen.queryByRole('option', { name: /Chỉ gửi tiền/ })).toBeNull();
    expect(screen.queryByText('TS-88')).toBeNull();
  });
});
