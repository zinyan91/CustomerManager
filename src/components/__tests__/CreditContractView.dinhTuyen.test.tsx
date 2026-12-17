// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router';

vi.mock('../../lib/api/customerClassificationApi', () => ({
  fetchCustomerClassificationAPI: async () => new Map([[55, { HasLoan: true }], [77, { HasLoan: true }]]),
}));

const save = vi.hoisted(() => vi.fn(async () => ({})));
const mockFetchCustomers = vi.hoisted(() => vi.fn(async () => ([
  { Id: 55, FullName: 'Trần Thị B', CifKh: '900055', NationalId: '000000000055' },
  { Id: 77, FullName: 'Lê Văn C', CifKh: '900077' },
  { Id: 88, FullName: 'Khách tiền gửi', CifKh: '900088' },
])));
const mockFetchCreditContracts = vi.hoisted(() => vi.fn(async (): Promise<any[]> => []));
const mockFetchCollaterals = vi.hoisted(() => vi.fn(async (): Promise<any[]> => []));
const mockMortgages = vi.hoisted(() => vi.fn(async (): Promise<any[]> => []));
const mockCountKunn = vi.hoisted(() => vi.fn(async () => 0));

vi.mock('../../lib/api', () => ({
  fetchMortgageContractsAPI: mockMortgages,
  fetchCustomersAPI: mockFetchCustomers,
  fetchCreditContractsByCustomerAPI: mockFetchCreditContracts,
  fetchPledgeLoanBundleByCustomerAPI: async () => ({ loans: [], links: [], repayments: [] }),
  fetchContractsByCustomerAPI: async () => [],
  fetchCollateralsByCustomerAPI: mockFetchCollaterals,
  fetchRepaymentSchedulesAPI: async () => [],
  saveCreditContractAPI: save,
  deleteCreditContractAPI: async () => {},
  countKunnOfCreditContractAPI: mockCountKunn,
}));

import { parseLoanDocument } from '../../lib/contractIntake';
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

  it('Lỗi #14: chọn TSBĐ có khả năng bảo đảm = 0 vẫn cảnh báo khi hạn mức cấp > 0', async () => {
    mockFetchCollaterals.mockResolvedValueOnce([
      {
        Id: 901,
        CustomerId: 55,
        AssetCode: 'Sổ đỏ hết hạn',
        AssetType: 'Bất động sản',
        ValuationAmount: 0,
        MaxLtvPercent: 70,
        ValuationExpiryDate: '2020-01-01',
      },
    ]);
    dungLenO('/customers/55/credit-contracts');
    fireEvent.click(await screen.findByRole('button', { name: 'Tạo hợp đồng' }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.click(dialog.getByText('Sổ đỏ hết hạn'));
    fireEvent.change(dialog.getByPlaceholderText('VD: 1.000.000.000'), { target: { value: '500000000' } });
    expect(await dialog.findByText(/vượt quá Khả năng bảo đảm khả dụng/)).toBeTruthy();
  });

  it('Lỗi #15: countKunnOfCreditContractAPI lỗi khi xoá HĐTD phải hiện thông báo lỗi thay vì unhandled rejection', async () => {
    mockFetchCreditContracts.mockResolvedValueOnce([
      {
        Id: 301,
        CustomerId: 55,
        HdtdNumber: 'HDTD-LOI-XOA',
        LoanMethod: 'Hạn mức tín dụng',
        ContractAmount: 1_000_000_000,
        IsClosed: false,
      },
    ]);
    mockCountKunn.mockRejectedValueOnce(new Error('Lỗi mạng kiểm tra KUNN'));
    dungLenO('/customers/55/credit-contracts');
    await screen.findByText(/HDTD-LOI-XOA/);
    fireEvent.click(screen.getByTitle('Xóa HĐTD'));
    expect(await screen.findByText('Lỗi mạng kiểm tra KUNN')).toBeTruthy();
  });

  it('Lỗi #16: danh sách khách tải xong nhưng rỗng vẫn báo lỗi không tìm thấy khách hàng theo URL', async () => {
    mockFetchCustomers.mockResolvedValueOnce([]);
    dungLenO('/customers/55/credit-contracts');
    expect(await screen.findByText('Không tìm thấy khách hàng hoặc bạn không có quyền truy cập.')).toBeTruthy();
  });
});

it.each([false, true])('Felix chọn TSBĐ và đợi duyệt mới ghi, HĐTD đã có (%s)', async existing => {
  save.mockClear();
  mockFetchCreditContracts.mockResolvedValueOnce(existing ? [{
    CustomerId: 55, Id: 101, HdtdNumber: '01/HĐTD_2/TEST', Note: 'Giữ ghi chú', ContractAmount: 1000000000,
  }] : []);
  mockFetchCollaterals.mockResolvedValueOnce([{ Id: 90, CustomerId: 55, AssetCode: 'TS90', AssetType: 'Loại 1', AppraisedValue: 5000000000 }]);
  mockMortgages.mockResolvedValueOnce([{ Id: 1, CustomerId: 55, MortgageNumber: 'M1', CollateralIds: [90], CreditContractIds: [], IsReleased: false }]);
  const source = { postMessage: vi.fn() } as unknown as Window;
  vi.stubGlobal('opener', source);
  history.replaceState(null, '', '/customers/55/credit-contracts#credit-contract');
  try {
    dungLenO('/customers/55/credit-contracts');
    await screen.findByRole('button', { name: 'Tạo hợp đồng' });
    const doc = parseLoanDocument({
      number: '01/HĐTD_2/TEST', amount: 3000000000, method: 'single', purpose: 'Mua bất động sản',
      loanMonths: 180, borrowers: [{ nationalId: '000000000055' }], mortgages: [{ number: 'M1' }],
    });
    fireEvent(window, new MessageEvent('message', { source, origin: window.location.origin,
      data: { type: 'credit-contract', draft: { customerId: 55, document: doc } } }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByDisplayValue('01/HĐTD_2/TEST')).toBeTruthy();
    expect(dialog.getByDisplayValue('180')).toBeTruthy();
    expect(dialog.getByText('HĐTC M1')).toBeTruthy();
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole('button', { name: existing ? 'Lưu cập nhật HĐTD' : 'Tạo mới HĐTD' }));
    await waitFor(() => expect(save).toHaveBeenCalledWith(expect.objectContaining({
      ...(existing ? { Id: 101, Note: 'Giữ ghi chú' } : { Id: undefined }),
      CustomerId: 55, HdtdNumber: '01/HĐTD_2/TEST', ContractAmount: 3000000000,
      LoanMethod: 'Cho vay từng lần', LoanPurpose: 'Mua bất động sản', LoanTenorMonths: 180, CollateralIds: '90',
    })));
  } finally {
    vi.unstubAllGlobals();
    history.replaceState(null, '', '/');
  }
});
