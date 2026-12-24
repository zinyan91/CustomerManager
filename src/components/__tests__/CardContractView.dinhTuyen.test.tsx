// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router';

vi.mock('../../lib/api/customerClassificationApi', () => ({
  fetchCustomerClassificationAPI: async () => new Map([
    [55, { HasLoan: true, HasDeposit: true }],
    [999, { HasDeposit: true }],
  ]),
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ can: () => true }) }));
vi.mock('../../lib/api/cardDirectoryApi', () => ({
  fetchCardDirectoryAPI: async () => [{
    CardId: '00000000001', Cif: '900055', CustomerName: 'Khách tên cũ', ContractNumber: null,
    ProductPlan: 'MCCR_STAND', PlasticCode: '', Status: 'U', CreditLimit: 0, PolicyCode: '',
  }],
}));
vi.mock('../../lib/api', () => ({
  fetchCustomersAPI: async () => ([
    { Id: 55, FullName: 'Trần Thị B', CifKh: '900055' },
    { Id: 999, FullName: 'Khách chỉ gửi', CifKh: '999' },
    { Id: 77, FullName: 'Lê Văn C', CifKh: '900077' },
  ]),
  fetchCollateralsByCustomerAPI: async () => [],
  fetchContractsByCustomerAPI: async () => [],
  fetchSavingsBooksByCustomerAPI: async () => [],
  fetchPledgeLoanBundleByCustomerAPI: async () => ({ loans: [], links: [], repayments: [] }),
  fetchCardContractsByCustomerAPI: async () => [],
  fetchCardContractsStrictAPI: async () => [],
  fetchCardSupplementaryHoldersAPI: async () => [],
  saveCardContractAPI: async () => ({}),
  replaceCardSupplementaryHoldersAPI: async () => {},
  deleteCardContractAPI: async () => {},
}));

import { CardContractView } from '../views/CardContractView';

function ViTri() {
  const { pathname } = useLocation();
  return <span data-testid="path">{pathname}</span>;
}

afterEach(cleanup);

function dungLenO(duongDan: string) {
  return render(
    <MemoryRouter initialEntries={[duongDan]}>
      <Routes>
        <Route path="/credit-cards" element={<><CardContractView /><ViTri /></>} />
        <Route path="/customers/:customerId/credit-cards" element={<><CardContractView /><ViTri /></>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('CardContractView lấy khách từ URL', () => {
  it('đọc thẻ đã lưu trực tiếp bằng CIF và để trống số HĐ', async () => {
    dungLenO('/customers/55/credit-cards');
    const row = await screen.findByRole('row', { name: /Trần Thị B/ });
    expect(row.textContent).toContain('Mastercard Credit Happy');
    expect(row.querySelectorAll('td')[1]?.textContent).toBe('');
  });
  it('chọn khách thì đường dẫn đổi sang đường lồng', async () => {
    dungLenO('/credit-cards');
    const o = await screen.findByRole('combobox');
    fireEvent.change(o, { target: { value: '77' } });
    await waitFor(() => expect(screen.getByTestId('path').textContent).toBe('/customers/77/credit-cards'));
  });

  it('vào thẳng đường lồng thì ô chọn đã sẵn đúng khách', async () => {
    dungLenO('/customers/55/credit-cards');
    await waitFor(() => {
      expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('55');
    });
  });
});

it('bộ chọn thẻ giữ khách vay kiêm gửi, loại khách chỉ gửi', async () => {
  dungLenO('/credit-cards');
  expect(await screen.findByRole('option', { name: /Trần Thị B/ })).toBeTruthy();
  expect(screen.queryByRole('option', { name: /Khách chỉ gửi/ })).toBeNull();
});
