// @vitest-environment jsdom
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';

const extend = vi.hoisted(() => vi.fn());
const base = { CustomerId: 55, LoanMethod: 'Hạn mức tín dụng', ContractAmount: 1_000_000_000, IsClosed: false };
vi.mock('../../lib/api/customerClassificationApi', () => ({
  fetchCustomerClassificationAPI: async () => new Map([[55, { HasLoan: true }]]),
}));

vi.mock('../../lib/api', () => ({
  extendApprovalAPI: extend,
  fetchMortgageContractsAPI: async () => [],
  fetchCustomersAPI: async () => [{ Id: 55, FullName: 'Trần Thị B', CifKh: '900055' }],
  fetchCreditContractsByCustomerAPI: async () => [
    { ...base, Id: 1, HdtdNumber: 'HDTD-DA-TAT-TOAN', ContractStartDate: '2024-01-01', ContractEndDate: '2025-01-01', IsClosed: true },
    { ...base, Id: 2, HdtdNumber: 'HDTD-CU', ContractStartDate: '2025-07-08', ContractEndDate: '2026-07-08' },
    { ...base, Id: 3, HdtdNumber: 'HDTD-MOI', LoanTenorMonths: 12, ContractStartDate: '2026-08-22', ContractEndDate: '2027-08-21', RenewsCreditContractId: 2 },
  ],
  fetchPledgeLoanBundleByCustomerAPI: async () => ({ loans: [], links: [], repayments: [] }),
  fetchContractsByCustomerAPI: async () => [],
  fetchCollateralsByCustomerAPI: async () => [],
  fetchRepaymentSchedulesAPI: async () => [],
  saveCreditContractAPI: async () => ({}),
  deleteCreditContractAPI: async () => {},
  countKunnOfCreditContractAPI: async () => 0,
}));

import { CreditContractView } from '../views/CreditContractView';

afterEach(cleanup);

const dungLen = () => render(
  <MemoryRouter initialEntries={['/customers/55/credit-contracts']}>
    <Routes>
      <Route path="/customers/:customerId/credit-contracts" element={<CreditContractView />} />
    </Routes>
  </MemoryRouter>,
);

describe('CreditContractView — HĐTD đã tái tục và đã tất toán ẩn riêng', () => {
  it('lưu sửa đổi trên HĐTD hiện hữu và hiển thị lịch sử, không tạo HĐTD tái tục', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-02-02T05:00:00Z'));
    try {
      extend.mockImplementationOnce((cc, initial, entry) => ({
        ...cc, InitialApprovalEndDate: initial, ApprovalExtensions: [entry],
      }));
      dungLen();
      fireEvent.click(await screen.findByRole('button', { name: 'Gia hạn' }));
      fireEvent.change(screen.getByLabelText('Hạn phê duyệt ban đầu'), { target: { value: '01/02/2027' } });
      fireEvent.change(screen.getByLabelText('Hình thức gia hạn'), { target: { value: 'amendment' } });
      fireEvent.change(screen.getByLabelText('Số văn bản sửa đổi, bổ sung'), { target: { value: 'BS-02' } });
      fireEvent.click(screen.getByRole('button', { name: 'Lưu gia hạn' }));
      expect(await screen.findByText(/Sửa đổi, bổ sung số BS-02/)).toBeTruthy();
      expect(extend).toHaveBeenCalledWith(expect.objectContaining({ Id: 3, RenewsCreditContractId: 2 }),
        '2027-02-01', { kind: 'amendment', reviewedOn: '2027-02-02', documentNo: 'BS-02', until: '2027-08-21' });
      expect(screen.queryByRole('button', { name: 'Gia hạn' })).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('mặc định chỉ hiện HĐTD đang dùng; tick riêng từng nhóm để hiện lại, nhãn tách bạch', async () => {
    dungLen();
    await screen.findByText(/HDTD-MOI/);
    expect(screen.queryByText(/HDTD-CU/)).toBeNull();
    expect(screen.queryByText(/HDTD-DA-TAT-TOAN/)).toBeNull();

    fireEvent.click(screen.getByLabelText('Hiện 1 HĐTD đã tái tục'));
    expect(await screen.findByText(/HDTD-CU/)).toBeTruthy();
    expect(screen.getByText('ĐÃ TÁI TỤC')).toBeTruthy();
    expect(screen.queryByText(/HDTD-DA-TAT-TOAN/)).toBeNull();

    fireEvent.click(screen.getByLabelText('Hiện 1 HĐTD đã tất toán'));
    expect(await screen.findByText(/HDTD-DA-TAT-TOAN/)).toBeTruthy();
    expect(screen.getByText('ĐÃ TẤT TOÁN')).toBeTruthy();
  });

  it('mở Sửa HĐTD dưới StrictMode giữ nguyên ContractEndDate đã lưu, chỉ tính lại khi đổi kỳ hạn', async () => {
    render(
      <StrictMode>
        <MemoryRouter initialEntries={['/customers/55/credit-contracts']}>
          <Routes>
            <Route path="/customers/:customerId/credit-contracts" element={<CreditContractView />} />
          </Routes>
        </MemoryRouter>
      </StrictMode>,
    );

    await screen.findByText(/HDTD-MOI/);
    fireEvent.click(screen.getByRole('button', { name: 'Sửa' }));

    expect(await screen.findByDisplayValue('21/08/2027')).toBeTruthy();

    const tenorInput = screen.getByDisplayValue('12');
    fireEvent.change(tenorInput, { target: { value: '24' } });
    expect(await screen.findByDisplayValue('22/08/2028')).toBeTruthy();
  });
});
