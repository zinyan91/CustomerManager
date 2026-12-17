// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, within, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';

const mockDownload = vi.fn();
const mockBuild = vi.fn((_tables: unknown) => new Uint8Array([1]));
vi.mock('../../lib/xlsExport', async original => ({
  ...await original<object>(),
  downloadBytes: (...args: unknown[]) => mockDownload(...args),
}));
const savedCustomer = vi.hoisted(() => vi.fn());
vi.mock('../../lib/api/depositManagementApi', () => ({ fetchAssignedDepositCustomers: async () => [] }));

vi.mock('../../context/UserScopeContext', async importOriginal => {
  const original = await importOriginal<typeof import('../../context/UserScopeContext')>();
  return { ...original, useUserScope: () => ({
    ...original.useUserScope(),
    managedUsers: [{ userId: 'rbo', fullName: 'Cán bộ mẫu', role: 'user' }],
  }) };
});

vi.mock('../../lib/api/loanOfficerApi', () => ({
  listLoanOfficersAPI: async () => [
    { userId: 'rbo', code: '003133930', name: 'Cán bộ kinh doanh', position: 'rbo_staff' },
    { userId: null, code: '003189694', name: 'Nhân viên giao dịch A', position: 'teller_cashier' },
  ],
}));

vi.mock('../../lib/api/customerClassificationApi', () => ({
  fetchCustomerClassificationAPI: async () => new Map([
    [1, { HasLoan: true, HasDeposit: true, HasPledge: true, DebtGroup: 4, DebtPeriod: '2026-11-30' }],
    [2, { HasLoan: true, HasDeposit: false, DebtGroup: 1, DebtPeriod: '2026-11-30' }],
    [3, { HasLoan: false, HasDeposit: true, DebtGroup: null, DebtPeriod: null }],
    [5, { HasLoan: false, HasDeposit: false, HasPledge: true, DebtGroup: 1, DebtPeriod: '2026-11-30' }],
  ]),
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    session: { user: { id: 'test' } },
    user: { id: 'test', email: 'test@nganhang.vn' },
    role: 'master_admin',
    fullName: 'Quản trị thử',
    isMasterAdmin: true,
    isUserAdmin: false,
    isAdmin: true,
    isUser: false,
    can: () => true,
    loading: false,
    signIn: async () => {},
    signOut: async () => {},
  }),
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock('../../lib/reports/loanPortfolioWorkbook', async importOriginal => ({
  ...await importOriginal<object>(),
  buildLoanPortfolioWorkbook: (tables: unknown) => mockBuild(tables),
}));
vi.mock('../../lib/reports/alertLoader',()=>({loadAlertSnapshot:async()=>({
  today:'2026-10-20',customers:[],contracts:[],collaterals:[],creditContracts:[],periods:[],paidPrincipalMap:{},
})}));

vi.mock('../../lib/api', () => {
  const customers = [
    { Id: 1, FullName: 'Nguyễn Văn A', CifKh: '123456', ManagerCif: '3189694', OfficerCode: '003133930' },
    { Id: 2, FullName: 'Trần Văn B', CifKh: '234567', ManagerCif: '004567' },
    { Id: 3, FullName: 'Lê Văn C', CifKh: '345678' },
    { Id: 4, FullName: 'Hồ sơ mới', CifKh: '456789' },
    { Id: 5, FullName: 'Khách chỉ cầm cố', CifKh: '567890' },
  ];
  return {
  fetchCustomersAPI: async ({ cif = '' } = {}) => customers.filter(c => c.CifKh.includes(cif)),
  fetchCustomersStrictAPI: async () => customers,
  saveCustomerAPI: savedCustomer,
  deleteCustomerAPI: async () => {},
  setCustomerArchivedAPI: async () => ({ Id: 1 }),
  };
});

import { CustomerListView } from '../views/CustomerListView';
import { ReportCenterView } from '../views/ReportCenterView';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it('lưu mã CBQL cùng tài khoản phụ trách mới', async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><CustomerListView /></MemoryRouter>);
  await user.click((await screen.findAllByText('Nguyễn Văn A'))[0]);
  await user.selectOptions(screen.getByLabelText('Người phụ trách (tài khoản)'), 'rbo');
  await user.click(screen.getByRole('button', { name: /lưu thay đổi|cập nhật/i }));
  await waitFor(() => expect(savedCustomer).toHaveBeenCalledWith(expect.objectContaining({
    Id: 1, OwnerId: 'rbo', OfficerCode: '003133930', ManagerCif: '003133930',
  })));
});

it('tách KH vay, KH tiền gửi, KH cầm cố và hồ sơ chưa phân loại', async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><CustomerListView /></MemoryRouter>);
  expect(screen.queryByRole('tab', { name: 'Tất cả' })).toBeNull();
  expect(screen.getByRole('tab', { name: 'KH vay' }).getAttribute('aria-selected')).toBe('true');
  await screen.findAllByText('Nguyễn Văn A');
  expect(screen.queryAllByText('Lê Văn C')).toHaveLength(0);
  expect(screen.queryAllByText('Khách chỉ cầm cố')).toHaveLength(0);
  expect(screen.queryByRole('columnheader', { name: 'Nhóm nợ báo cáo' })).toBeNull();
  expect(screen.queryByText('Nhóm 4')).toBeNull();
  await user.click(screen.getByRole('tab', { name: 'KH tiền gửi' }));
  expect(screen.queryByRole('columnheader', { name: 'Tiến độ hồ sơ' })).toBeNull();
  expect(await screen.findByRole('option', { name: 'Nhân viên giao dịch A' })).toBeTruthy();
  expect(await screen.findByRole('cell', { name: 'Nhân viên giao dịch A' })).toBeTruthy();
  expect(screen.queryByRole('option', { name: 'Cán bộ kinh doanh' })).toBeNull();
  expect(screen.getAllByText('Nguyễn Văn A').length).toBeGreaterThan(0);
  expect(screen.getAllByText('Lê Văn C').length).toBeGreaterThan(0);
  expect(screen.queryAllByText('Trần Văn B')).toHaveLength(0);
  await user.click(screen.getByRole('tab', { name: 'KH cầm cố' }));
  expect(screen.getAllByText('Khách chỉ cầm cố').length).toBeGreaterThan(0);
  expect(screen.getAllByText('Nguyễn Văn A').length).toBeGreaterThan(0);
  expect(screen.queryAllByText('Trần Văn B')).toHaveLength(0);
  await user.click(screen.getByRole('tab', { name: 'KH chưa phân loại' }));
  expect(screen.getAllByText('Hồ sơ mới').length).toBeGreaterThan(0);
  expect(screen.queryAllByText('Lê Văn C')).toHaveLength(0);
});

it('giữ các lựa chọn Mã CBQL khi tìm theo CIF khách hàng', async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><CustomerListView /></MemoryRouter>);
  const managerFilter = screen.getByRole('combobox', { name: 'Mã CBQL' });
  await screen.findByRole('option', { name: '003133930' });
  await user.selectOptions(managerFilter, '003133930');
  expect(screen.queryAllByText('Trần Văn B')).toHaveLength(0);

  const customerSearch = screen.getByPlaceholderText('Mã CIF...');
  await user.type(customerSearch, '234567');
  await screen.findByText('Không tìm thấy khách hàng nào.');
  await user.selectOptions(managerFilter, '000004567');
  expect((await screen.findAllByText('Trần Văn B')).length).toBeGreaterThan(0);
  expect(screen.getByRole('option', { name: '003133930' })).toBeTruthy();

  await user.clear(customerSearch);
  await user.click(screen.getByRole('tab', { name: 'KH tiền gửi' }));
  const transactionFilter = screen.getByRole('combobox', { name: 'Nhân sự giao dịch' });
  await screen.findByRole('option', { name: 'Nhân viên giao dịch A' });
  await user.selectOptions(transactionFilter, 'none');
  expect((await screen.findAllByText('Lê Văn C')).length).toBeGreaterThan(0);
  await user.selectOptions(transactionFilter, '003189694');
  expect((await screen.findAllByText('Nguyễn Văn A')).length).toBeGreaterThan(0);
});

describe('Nút xuất danh mục đang vay chuyển về báo cáo', () => {
  it('không còn nút xuất ở danh sách khách hàng', async () => {
    render(
      <MemoryRouter>
        <CustomerListView />
      </MemoryRouter>
    );

    expect((await screen.findAllByText('Nguyễn Văn A')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /XUẤT DANH MỤC ĐANG VAY/i })).toBeNull();
    expect(mockDownload).not.toHaveBeenCalled();
  });
  it('tab Danh mục đang vay xuất đúng nhóm nợ đang chọn',async()=>{
    const user=userEvent.setup();
    render(<MemoryRouter><ReportCenterView /></MemoryRouter>);
    await user.click(screen.getByRole('tab',{name:'Danh mục đang vay'}));
    await user.click(await screen.findByRole('button',{name:'Nhóm 1'}));
    expect(screen.getByRole('button',{name:'Nhóm 1'}).getAttribute('aria-pressed')).toBe('true');
    await user.click(screen.getByRole('button',{name:'Xuất báo cáo'}));
    const dialog = within(await screen.findByRole('dialog',{name:'Xuất báo cáo'}));
    await user.click(dialog.getByRole('button',{name:'Xuất báo cáo'}));
    await waitFor(() => expect(mockDownload).toHaveBeenCalledTimes(1));
    expect(mockBuild).toHaveBeenCalledWith(['secured','matrix','pledge'].map(id => expect.objectContaining({ id })));
    expect(mockDownload.mock.calls[0][0]).toEqual(mockBuild.mock.results[0].value);
  });
});
