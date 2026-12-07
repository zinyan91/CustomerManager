// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router';

vi.mock('../../lib/api/customerClassificationApi', () => ({
  fetchCustomerClassificationAPI: async () => new Map([[55, { HasLoan: true }], [77, { HasLoan: true }]]),
}));

const save = vi.hoisted(() => vi.fn(async () => ({})));
vi.mock('../../lib/api', () => ({
  fetchMortgageContractsAPI: async () => [],
  fetchCustomersAPI: async () => ([
    { Id: 55, FullName: 'Trần Thị B', CifKh: '900055' },
    { Id: 77, FullName: 'Lê Văn C', CifKh: '900077' },
    { Id: 88, FullName: 'Khách tiền gửi', CifKh: '900088' },
  ]),
  fetchCreditContractsByCustomerAPI: async () => [],
  fetchPledgeLoanBundleByCustomerAPI: async () => ({ loans: [], links: [], repayments: [] }),
  fetchContractsByCustomerAPI: async () => [],
  fetchCollateralsByCustomerAPI: async () => [],
  fetchRepaymentSchedulesAPI: async () => [],
  saveCreditContractAPI: save,
  deleteCreditContractAPI: async () => {},
  countKunnOfCreditContractAPI: async () => 0,
}));

import { CreditContractView } from '../views/CreditContractView';

function ViTri() {
  const { pathname } = useLocation();
  return <span data-testid="path">{pathname}</span>;
}

afterEach(cleanup);

function dungLenO(duongDan: string) {
  return render(
    <MemoryRouter initialEntries={[duongDan]}>
      <Routes>
        <Route path="/credit-contracts" element={<><CreditContractView /><ViTri /></>} />
        <Route path="/customers/:customerId/credit-contracts" element={<><CreditContractView /><ViTri /></>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('CreditContractView lấy khách từ URL', () => {
  it('chỉ lưu HĐTD thiếu tài sản khi đã tick Không có TSBĐ', async () => {
    save.mockClear();
    dungLenO('/customers/55/credit-contracts');
    fireEvent.click(await screen.findByRole('button', { name: 'Tạo hợp đồng' }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.change(dialog.getByPlaceholderText('VD: HĐTD-2026/001...'), { target: { value: 'HDTD-TIN-CHAP' } });
    const submit = dialog.getByRole('button', { name: 'Tạo mới HĐTD' });
    fireEvent.submit(submit.closest('form')!);
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole('checkbox', { name: 'Không có TSBĐ' }));
    fireEvent.submit(submit.closest('form')!);
    await waitFor(() => expect(save).toHaveBeenCalledWith(expect.objectContaining({
      CustomerId: 55, HdtdNumber: 'HDTD-TIN-CHAP', IsUnsecured: true, CollateralIds: null,
    })));
  });
  it('chỉ hiện khách vay và đổi khách trực tiếp trên HĐTD', async () => {
    dungLenO('/credit-contracts');
    const o = screen.getByRole('combobox', { name: 'KH vay' });
    await screen.findByRole('option', { name: /Lê Văn C/ });
    expect(screen.queryByRole('option', { name: /Khách tiền gửi/ })).toBeNull();
    expect(screen.queryByRole('checkbox', { name: 'Hiện tất cả KH' })).toBeNull();
    expect(screen.getByRole('option', { name: /Trần Thị B/ })).toBeTruthy();
    fireEvent.change(o, { target: { value: '77' } });
    await waitFor(() => expect(screen.getByTestId('path').textContent).toBe('/customers/77/credit-contracts'));
    fireEvent.change(await screen.findByRole('combobox', { name: 'KH vay' }), { target: { value: '55' } });
    await waitFor(() => expect(screen.getByTestId('path').textContent).toBe('/customers/55/credit-contracts'));
  });

  it('bỏ chọn khách thì về đường phẳng', async () => {
    dungLenO('/customers/55/credit-contracts');
    await waitFor(() => {
      expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('55');
    });
    const o = screen.getByRole('combobox');
    fireEvent.change(o, { target: { value: '' } });
    await waitFor(() => expect(screen.getByTestId('path').textContent).toBe('/credit-contracts'));
  });

  it('vào thẳng đường lồng thì ô chọn đã sẵn đúng khách', async () => {
    dungLenO('/customers/55/credit-contracts');
    await waitFor(() => {
      expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('55');
    });
  });
});
