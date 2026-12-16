// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { LanguageProvider } from '../../context/LanguageContext';
import { ThemeProvider } from '../../context/ThemeContext';
import { can, type AppRole, type Capability } from '../../lib/permissions';
import { Header } from '../Header';

const state = vi.hoisted(() => ({
  role: 'user' as AppRole,
  disabled: [] as string[],
  signOut: vi.fn(),
  confirmResult: true,
  selectedUserId: 'all',
  setSelectedUserId: vi.fn(),
  managedUsers: [
    { userId: 'u1', fullName: 'Nguyễn Văn An', role: 'user', customerCount: 5 },
    { userId: 'u2', fullName: 'Trần Thị Bình', role: 'user_admin', customerCount: 3 },
  ],
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'me', email: 'congbang@vietbank.vn' },
    role: state.role,
    fullName: 'Công Bằng',
    isAdmin: state.role === 'master_admin',
    can: (cap: Capability) => can(state.role, cap),
    roleLoading: false,
    signOut: state.signOut,
  }),
}));

vi.mock('../../context/ConfirmContext', () => ({
  useConfirm: () => vi.fn(async () => state.confirmResult),
}));

vi.mock('../../context/UserScopeContext', () => ({
  useUserScope: () => ({
    managedUsers: state.managedUsers,
    selectedUserId: state.selectedUserId,
    setSelectedUserId: state.setSelectedUserId,
    selectedUser: state.managedUsers.find(u => u.userId === state.selectedUserId) ?? null,
    error: null,
  }),
}));

function Fixture({ showUserScope = true }: { showUserScope?: boolean }) {
  const loc = useLocation();
  return (
    <>
      <Header showUserScope={showUserScope} />
      <output data-testid="path">{loc.pathname}</output>
    </>
  );
}

function dungLen(path = '/dashboard', showUserScope = true) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ThemeProvider>
        <LanguageProvider>
          <Fixture showUserScope={showUserScope} />
        </LanguageProvider>
      </ThemeProvider>
    </MemoryRouter>,
  );
}

vi.mock('../../context/ModulesContext', () => ({
  useOptionalModules: () => ({ ready: true, allowed: ['dispatch'], disabledFeatures: state.disabled }),
}));

beforeEach(() => {
  state.disabled = [];
  state.role = 'user';
  state.confirmResult = true;
  state.selectedUserId = 'all';
  state.signOut.mockReset();
  state.setSelectedUserId.mockReset();
});

afterEach(cleanup);

it('mở Workspace trong tab trình duyệt mới khi có quyền Văn thư', () => {
  dungLen();
  const link = screen.getByRole('link', { name: /Workspace/ });
  expect(link.getAttribute('href')).toBe('https://workspace.felixhome.tech/');
  expect(link.getAttribute('target')).toBe('_blank');
  expect(link.getAttribute('rel')).toContain('noopener');
});

it('ẩn Workspace khi tài khoản bị tắt chức năng cuối cùng', () => {
  state.disabled = ['dispatches'];
  dungLen();
  expect(screen.queryByRole('link', { name: /Workspace/ })).toBeNull();
  expect(screen.getByRole('link', { name: 'Ứng dụng' }).getAttribute('href')).toBe('https://apps.felixhome.tech/');
});

describe('Header mới — gọn tài khoản, Quản trị, bỏ Trực tuyến', () => {
  it('không còn hiển thị nút hay chữ Trực tuyến', () => {
    dungLen();
    expect(screen.queryByText('Trực tuyến')).toBeNull();
    expect(screen.queryByText('Mất kết nối máy chủ')).toBeNull();
  });

  it('gom Cài đặt hệ thống và Đăng xuất vào dropdown Tài khoản', async () => {
    dungLen('/dashboard');
    expect(screen.queryByRole('menuitem', { name: 'Đăng xuất' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Tài khoản' }));
    const menu = screen.getByRole('menu', { name: 'Menu tài khoản' });
    expect(within(menu).getByText('congbang@vietbank.vn')).toBeTruthy();

    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Cài đặt hệ thống' }));
    expect(screen.getByTestId('path').textContent).toBe('/settings');

    fireEvent.click(screen.getByRole('button', { name: 'Tài khoản' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Đăng xuất' }));
    await vi.waitFor(() => expect(state.signOut).toHaveBeenCalledTimes(1));
  });

  it('gom chuyển đổi tài khoản vào trong dropdown Tài khoản khi có quyền scope.switch', () => {
    state.role = 'master_admin';
    dungLen('/customers', true);
    fireEvent.click(screen.getByRole('button', { name: 'Tài khoản' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Chuyển đổi tài khoản/ }));
    fireEvent.click(screen.getByRole('button', { name: /Nguyễn Văn An/ }));
    expect(state.setSelectedUserId).toHaveBeenCalledWith('u1');

    cleanup();
    dungLen('/admin', false);
    fireEvent.click(screen.getByRole('button', { name: 'Tài khoản' }));
    expect(screen.queryByRole('menuitem', { name: /Chuyển đổi tài khoản/ })).toBeNull();
  });

  it('chỉ Admin thấy nút Quản trị', () => {
    state.role = 'user';
    dungLen();
    expect(screen.queryByRole('button', { name: 'Quản trị' })).toBeNull();

    cleanup();
    state.role = 'master_admin';
    dungLen();
    fireEvent.click(screen.getByRole('button', { name: 'Quản trị' }));
    const adminMenu = screen.getByRole('menu', { name: 'Quản trị hệ thống' });
    expect(within(adminMenu).getAllByRole('menuitem').map(m => m.textContent?.trim())).toEqual([
      'Tổng quan',
      'Người dùng và Cán bộ quản lý',
      'Cài đặt chức năng',
      'Team',
      'Dữ liệu KPI',
      'Chuyển giao khách hàng',
      'Cấu hình kho lưu trữ',
      'Trợ lý AI',
    ]);

    fireEvent.click(within(adminMenu).getByRole('menuitem', { name: 'Người dùng và Cán bộ quản lý' }));
    expect(screen.getByTestId('path').textContent).toBe('/admin/users');

    cleanup();
    state.role = 'user_admin';
    dungLen();
    expect(screen.queryByRole('button', { name: 'Quản trị' })).toBeNull();
  });
});
