// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, within, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ModulesContext } from '../../context/ModulesContext';
import { MemoryRouter, Route, Routes } from 'react-router';

const mockDownload = vi.fn();
const mockBuild = vi.fn((_tables: unknown) => new Uint8Array([1]));
vi.mock('../../lib/xlsExport', async original => ({
  ...await original<object>(),
  downloadBytes: (...args: unknown[]) => mockDownload(...args),
}));
const savedCustomer = vi.hoisted(() => vi.fn());
const assignedCustomers = vi.hoisted(() => vi.fn().mockResolvedValue([]));
const transferDeposit = vi.hoisted(() => vi.fn());
vi.mock('../../lib/api/depositManagementApi', () => ({
  fetchAssignedDepositCustomers: assignedCustomers,
  fetchDepositAssignmentCodes: async () => new Map([[1, '003189694']]),
  fetchDepositRecipients: async () => [
    { Code: '003189694', Name: 'Nhân viên giao dịch A', UserId: 'a' },
    { Code: '002', Name: 'Nhân viên giao dịch B', UserId: 'b' },
  ],
  transferDepositCustomer: transferDeposit,
}));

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
    { userId: 'b', code: '002', name: 'Nhân viên giao dịch B', position: 'controller' },
    { userId: 'a', code: '003189694', name: 'Nhân viên giao dịch A', position: 'teller_cashier' },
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
    { Id: 3, FullName: 'Lê Văn C', CifKh: '345678', OfficerCode: '888888888' },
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
  expect(screen.queryByRole('option', { name: '888888888' })).toBeNull();
  expect(screen.queryByRole('columnheader', { name: 'Nhóm nợ báo cáo' })).toBeNull();
  expect(screen.queryByText('Nhóm 4')).toBeNull();
  await user.click(screen.getByRole('tab', { name: 'KH chưa phân loại' }));
  expect(screen.getAllByText('Hồ sơ mới').length).toBeGreaterThan(0);
  expect(screen.queryAllByText('Lê Văn C')).toHaveLength(0);
  expect(screen.queryByRole('tab', { name: 'KH tiền gửi' })).toBeNull();
  cleanup();
  render(<MemoryRouter><CustomerListView deposits /></MemoryRouter>);
  expect(screen.queryByRole('tab', { name: 'KH vay' })).toBeNull();
  await screen.findAllByText('Lê Văn C');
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
  cleanup();
  render(<MemoryRouter><CustomerListView deposits /></MemoryRouter>);
  expect(screen.queryByRole('tab', { name: 'KH vay' })).toBeNull();
  await screen.findAllByText('Lê Văn C');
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

it('tài khoản chỉ có quyền tiền gửi thấy khách được giao và không thấy cầm cố', async () => {
  assignedCustomers.mockResolvedValueOnce([{ Id: 99, FullName: 'Khách được giao', CifKh: '123456789' }]);
  render(<MemoryRouter>
    <ModulesContext.Provider value={{ allowed: ['deposit'], ready: true, disabledFeatures: [], error: null, reload: vi.fn() }}>
      <CustomerListView deposits />
    </ModulesContext.Provider>
  </MemoryRouter>);
  expect((await screen.findAllByText('Khách được giao')).length).toBeGreaterThan(0);
  expect(screen.queryByText('Nguyễn Văn A')).toBeNull();
  expect(screen.queryByRole('tab', { name: 'KH cầm cố' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Chuyển giao' })).toBeNull();
});

it('liên kết cũ của khách chỉ gửi mở hồ sơ và đóng về danh sách tiền gửi', async () => {
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={['/customers/3/profile']}>
    <Routes>
      <Route path="/customers/:customerId/profile" element={<CustomerListView />} />
      <Route path="/deposit-customers" element={<CustomerListView key="deposit" deposits />} />
    </Routes>
  </MemoryRouter>);
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByText(/HỒ SƠ KHÁCH HÀNG: Lê Văn C/)).toBeTruthy();
  expect(within(dialog).queryByText('KH vay')).toBeNull();
  expect(within(dialog).queryByLabelText('Mã CBQL')).toBeNull();
  expect(within(dialog).queryByLabelText('Người phụ trách (tài khoản)')).toBeNull();
  await user.click(within(dialog).getByRole('button', { name: /^hủy( bỏ)?$/i }));
  expect(await screen.findByRole('tab', { name: 'KH tiền gửi' })).toBeTruthy();
  expect(screen.queryByRole('tab', { name: 'KH vay' })).toBeNull();
});

it('chuyển riêng tiền gửi, hiển thị lỗi gốc và cập nhật bộ lọc sau khi máy chủ xác nhận', async () => {
  const user = userEvent.setup();
  transferDeposit.mockRejectedValueOnce(new Error('Phân công đã thay đổi')).mockResolvedValueOnce(undefined);
  render(<MemoryRouter><CustomerListView deposits /></MemoryRouter>);
  const row = await screen.findByRole('row', { name: /Nguyễn Văn A/ });
  await user.click(within(row).getByRole('button', { name: 'Chuyển giao' }));
  const dialog = within(await screen.findByRole('dialog'));
  expect(dialog.getByText('Nhân viên giao dịch A')).toBeTruthy();
  expect(dialog.queryByRole('option', { name: /giao dịch A/ })).toBeNull();
  await user.selectOptions(dialog.getByRole('combobox', { name: 'Người nhận' }), '002');
  const submit = dialog.getByRole('button', { name: 'Chuyển giao' });
  await user.click(submit);
  expect((await dialog.findByRole('alert')).textContent).toBe('Phân công đã thay đổi');
  await user.click(submit);
  expect(transferDeposit).toHaveBeenCalledWith(1, '003189694', expect.objectContaining({ Code: '002', UserId: 'b' }));
  expect(savedCustomer).not.toHaveBeenCalled();
  expect(await screen.findByRole('cell', { name: 'Nhân viên giao dịch B' })).toBeTruthy();
  await user.selectOptions(screen.getByRole('combobox', { name: 'Nhân sự giao dịch' }), '003189694');
  expect(screen.queryByRole('row', { name: /Nguyễn Văn A/ })).toBeNull();
  await user.click(screen.getByRole('tab', { name: 'KH cầm cố' }));
  expect(screen.queryByRole('button', { name: 'Chuyển giao' })).toBeNull();
});

it('gom thao tác phụ theo đúng khách và chỉ hiển thị một bộ lọc trạng thái', async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><CustomerListView deposits /></MemoryRouter>);
  const row = await screen.findByRole('row', { name: /Nguyễn Văn A/ });
  expect(within(row).getAllByRole('button')).toHaveLength(2);
  expect(screen.getByRole('button', { name: 'Đang làm việc (2)' }).getAttribute('aria-pressed')).toBe('true');
  await user.click(within(row).getByRole('button', { name: /Thao tác khác/ }));
  const actions = within(await screen.findByRole('dialog', { name: /Thao tác khác/ }));
  expect(actions.getByRole('button', { name: 'Xem tiền gửi' })).toBeTruthy();
  expect(actions.getByRole('button', { name: 'Lưu trữ hồ sơ' })).toBeTruthy();
  await user.click(actions.getByRole('button', { name: 'Sửa hồ sơ' }));
  expect(await screen.findByText(/HỒ SƠ KHÁCH HÀNG: Nguyễn Văn A/)).toBeTruthy();
  expect(screen.queryByRole('dialog', { name: /Thao tác khác/ })).toBeNull();
});
