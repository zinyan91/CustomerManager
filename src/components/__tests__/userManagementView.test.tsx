// @vitest-environment jsdom

import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render as renderRaw, screen, cleanup, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { ReactElement } from 'react';

const h = vi.hoisted(() => ({
  auth: { role: 'master_admin' as string | null, id: 'me' },
  api: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    modules: vi.fn(),
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: h.auth.id },
    role: h.auth.role,
    can: (c: string) => c === 'user.manage' && h.auth.role === 'master_admin',
  }),
}));
vi.mock('../../context/UserScopeContext', () => ({
  useUserScope: () => ({ managedUsers: [{ userId: 'u1', customerCount: 7 }] }),
}));
vi.mock('../../lib/api/userModulesApi', () => ({
  fetchAllUserAccess: async () => Object.fromEntries(Object.entries(await h.api.modules()).map(([id, modules]) => [id, { modules, disabledFeatures: [] }])),
  saveUserModules: vi.fn(),
  fetchOwnModules: vi.fn(),
}));
vi.mock('../../lib/api/userAdminApi', () => ({
  listAdminUsers: h.api.list,
  createAdminUser: h.api.create,
  updateAdminUser: h.api.update,
  deleteAdminUser: h.api.remove,
}));

vi.mock('../../hooks/useLoanOfficerAdmin', () => ({
  useLoanOfficerAdmin: () => ({ officers: [{ code: 'CB01', name: 'Cán bộ mẫu' }], loading: false }),
}));

import { AdminPeopleView } from '../views/AdminPeopleView';
import { UserManagementView } from '../views/UserManagementView';

const render = (ui: ReactElement) => renderRaw(<MemoryRouter>{ui}</MemoryRouter>);

const U = (p: Record<string, unknown>) => ({
  id: 'x', email: 'x@app.local', fullName: 'X', role: 'user', disabled: false, lastSignInAt: null, createdAt: '2026-01-01T00:00:00Z', ...p,
});

const USERS = [
  U({ id: 'me', email: 'me@app.local', fullName: 'Tôi', role: 'master_admin' }),
  U({ id: 'ua', email: 'ua@app.local', fullName: 'Quản trị viên', role: 'user_admin' }),
  U({ id: 'u1', email: 'u1@app.local', fullName: 'Nhân viên Một', role: 'user', rboLevel: 3 }),
  U({ id: 'u2', email: 'u2@app.local', fullName: 'Nhân viên Hai', role: 'user', rboLevel: 4, disabled: true }),
  U({ id: 'u3', email: 'u3@app.local', fullName: 'Chưa gán', role: null }),
];

beforeEach(() => {
  h.auth.role = 'master_admin';
  h.auth.id = 'me';
  Object.values(h.api).forEach(f => f.mockReset());
  h.api.list.mockResolvedValue(USERS);
  h.api.create.mockResolvedValue({ id: 'new' });
  h.api.update.mockResolvedValue({ id: 'u1' });
  h.api.remove.mockResolvedValue({ id: 'u1' });
  h.api.modules.mockResolvedValue({});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('UserManagementView', () => {
  it('hiện danh sách với vai trò, trạng thái và số khách phụ trách', async () => {
    render(<UserManagementView />);
    expect(await screen.findByText('Nhân viên Một')).toBeTruthy();
    const row = screen.getByText('Nhân viên Một').closest('tr')!;
    expect(within(row).getByText('7')).toBeTruthy();
    expect(within(row).getByText('Hoạt động')).toBeTruthy();
    expect(within(row).getByText('Nhân viên kinh doanh')).toBeTruthy();
    expect(within(screen.getByText('Nhân viên Hai').closest('tr')!).getByText('Chuyên viên kinh doanh')).toBeTruthy();
    expect(within(screen.getByText('Quản trị viên').closest('tr')!).getByText('Trưởng nhóm bán hàng KHCN')).toBeTruthy();
    expect(within(screen.getByText('Nhân viên Hai').closest('tr')!).getByText('Đã khóa')).toBeTruthy();
    expect(within(screen.getByText('Chưa gán').closest('tr')!).getByText('Chưa phân quyền')).toBeTruthy();
    expect(screen.getByText('5 tài khoản')).toBeTruthy();
  });

  it('không có quyền thì chỉ hiện thông báo và không gọi máy chủ', () => {
    h.auth.role = 'user';
    render(<UserManagementView />);
    expect(screen.getByRole('alert').textContent).toMatch(/Chỉ Admin/);
    expect(h.api.list).not.toHaveBeenCalled();
  });

  it('không cho khóa hay xóa chính mình', async () => {
    render(<UserManagementView />);
    await screen.findByText('Nhân viên Một');
    expect(screen.queryByLabelText(/^Khóa Tôi/)).toBeNull();
    expect(screen.queryByLabelText(/^Xóa Tôi/)).toBeNull();
    expect(screen.getByLabelText(/^Khóa Nhân viên Một/)).toBeTruthy();
  });

  it('SRBO không mở được quản trị người dùng', () => {
    h.auth.role = 'user_admin';
    h.auth.id = 'ua';
    render(<UserManagementView />);
    expect(screen.getByRole('alert').textContent).toMatch(/Chỉ Admin/);
    expect(h.api.list).not.toHaveBeenCalled();
  });

  it('khóa đăng nhập sau khi xác nhận thì gọi update disabled và nạp lại', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<UserManagementView />);
    await screen.findByText('Nhân viên Một');
    fireEvent.click(screen.getByLabelText(/^Khóa Nhân viên Một/));
    await waitFor(() => expect(h.api.update).toHaveBeenCalledWith({ userId: 'u1', disabled: true }));
    await waitFor(() => expect(h.api.list).toHaveBeenCalledTimes(2));
    expect((await screen.findByRole('status')).textContent).toMatch(/Đã khóa Nhân viên Một/);
  });

  it('hủy xác nhận thì không gọi máy chủ', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<UserManagementView />);
    await screen.findByText('Nhân viên Một');
    fireEvent.click(screen.getByLabelText(/^Xóa Nhân viên Một/));
    expect(h.api.remove).not.toHaveBeenCalled();
  });

  it('mở khóa tài khoản đang bị khóa', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<UserManagementView />);
    await screen.findByText('Nhân viên Hai');
    fireEvent.click(screen.getByLabelText(/^Mở khóa Nhân viên Hai/));
    await waitFor(() => expect(h.api.update).toHaveBeenCalledWith({ userId: 'u2', disabled: false }));
  });

  it('xóa thất bại thì hiện nguyên thông điệp của máy chủ', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    h.api.remove.mockRejectedValue(new Error('Tài khoản còn dữ liệu, hãy khóa đăng nhập.'));
    render(<UserManagementView />);
    await screen.findByText('Nhân viên Một');
    fireEvent.click(screen.getByLabelText(/^Xóa Nhân viên Một/));
    expect((await screen.findByRole('alert')).textContent).toMatch(/còn dữ liệu/);
  });

  it('lỗi tải danh sách hiện thông điệp, không giả làm "chưa có tài khoản"', async () => {
    h.api.list.mockRejectedValue(new Error('Chưa triển khai Edge Function "admin-users" trên Supabase.'));
    render(<UserManagementView />);
    expect((await screen.findByRole('alert')).textContent).toMatch(/Chưa triển khai Edge Function/);
  });

  it('thêm người dùng: kiểm mật khẩu, rồi gọi create với username chuẩn hóa', async () => {
    render(<UserManagementView />);
    await screen.findByText('Nhân viên Một');
    fireEvent.click(screen.getByRole('button', { name: /Thêm người dùng/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Thêm người dùng' });
    fireEvent.change(within(dialog).getByLabelText('Tên đăng nhập'), { target: { value: 'Moi' } });
    fireEvent.change(within(dialog).getByLabelText('Họ tên'), { target: { value: 'Người mới' } });
    fireEvent.change(within(dialog).getByLabelText('Mật khẩu tạm'), { target: { value: 'ngan' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Tạo tài khoản' }));
    expect(within(dialog).getByRole('alert').textContent).toMatch(/8/);
    expect(h.api.create).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText('Mật khẩu tạm'), { target: { value: 'matkhau-dai-1' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Tạo tài khoản' }));
    await waitFor(() =>
      expect(h.api.create).toHaveBeenCalledWith({ username: 'moi', fullName: 'Người mới', role: 'user', password: 'matkhau-dai-1' })
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('lỗi từ máy chủ khi tạo thì giữ form mở và hiện lỗi', async () => {
    h.api.create.mockRejectedValue(new Error('Email này đã được dùng cho một tài khoản khác.'));
    render(<UserManagementView />);
    await screen.findByText('Nhân viên Một');
    fireEvent.click(screen.getByRole('button', { name: /Thêm người dùng/ }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Tên đăng nhập'), { target: { value: 'testuser' } });
    fireEvent.change(within(dialog).getByLabelText('Họ tên'), { target: { value: 'A' } });
    fireEvent.change(within(dialog).getByLabelText('Mật khẩu tạm'), { target: { value: 'matkhau-dai-1' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Tạo tài khoản' }));
    expect((await within(dialog).findByRole('alert')).textContent).toMatch(/đã được dùng/);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('sửa vai trò gửi đúng role mới', async () => {
    render(<UserManagementView />);
    await screen.findByText('Nhân viên Một');
    fireEvent.click(screen.getByLabelText(/^Sửa Nhân viên Một/));
    const dialog = await screen.findByRole('dialog', { name: 'Sửa Nhân viên Một' });
    fireEvent.change(within(dialog).getByLabelText('Vai trò'), { target: { value: 'user_admin' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() => expect(h.api.update).toHaveBeenCalledWith({ userId: 'u1', username: 'u1', fullName: 'Nhân viên Một', role: 'user_admin', rboLevel: null }));
  });

  it('Admin lưu được mã nhân sự và bậc RBO khi sửa tài khoản', async () => {
    render(<UserManagementView />);
    await screen.findByText('Nhân viên Một');
    fireEvent.click(screen.getByLabelText(/^Sửa Nhân viên Một/));
    const dialog = await screen.findByRole('dialog', { name: 'Sửa Nhân viên Một' });
    fireEvent.change(within(dialog).getByLabelText('Mã nhân sự'), { target: { value: 'NV-001' } });
    const job = within(dialog).getByLabelText('Chức danh') as HTMLSelectElement;
    expect(job.selectedOptions[0].textContent).toBe('Nhân viên kinh doanh');
    fireEvent.change(job, { target: { value: '4' } });
    const level = within(dialog).getByLabelText('Bậc RBO') as HTMLSelectElement;
    expect([...level.options].map(option => option.value)).toEqual(['', '4', '5', '6']);
    fireEvent.change(within(dialog).getByLabelText('Bậc RBO'), { target: { value: '6' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() => expect(h.api.update).toHaveBeenCalledWith({
      userId: 'u1', username: 'u1', fullName: 'Nhân viên Một', employeeCode: 'NV-001', rboLevel: 6,
    }));
  });
});

describe('AdminPeopleView', () => {
  it('mở danh mục cán bộ trong cùng mục quản trị với người dùng', async () => {
    render(<AdminPeopleView />);
    await screen.findByText('Nhân viên Một');
    expect(screen.queryByRole('columnheader', { name: 'Module' })).toBeNull();
    expect(screen.queryByRole('link', { name: /Quyền chức năng/ })).toBeNull();
    expect(h.api.modules).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('tab', { name: 'Nhân viên kinh doanh' }));
    expect(await screen.findByRole('table', { name: 'Danh mục cán bộ quản lý' })).toBeTruthy();
    expect(screen.queryByText('Nhân viên Một')).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Bộ phận giao dịch' }));
    expect(await screen.findByRole('heading', { name: 'Bộ phận giao dịch' })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Người dùng' }));
    expect(await screen.findByText('Nhân viên Một')).toBeTruthy();
  });
});
