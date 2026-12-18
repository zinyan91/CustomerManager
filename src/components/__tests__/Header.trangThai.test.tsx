// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { LanguageProvider } from '../../context/LanguageProvider';
import { ThemeProvider } from '../../context/ThemeProvider';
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

it('không còn nút Office trong CRM', () => {
  dungLen();
  expect(screen.queryByRole('link', { name: /Office/ })).toBeNull();
});

it('đổi tên ứng dụng trên header và trong menu theo VI/EN', () => {
  render(<MemoryRouter><ThemeProvider><LanguageProvider>
    <Header appName="Office" />
  </LanguageProvider></ThemeProvider></MemoryRouter>);
  const heading = screen.getByRole('heading');
  expect(heading.textContent).toBe('Văn phòng');
  fireEvent.click(screen.getByRole('button', { name: 'Ứng dụng' }));
  fireEvent.click(screen.getByRole('button', { name: 'EN' }));
  expect(heading.textContent).toBe('Office');
  const menu = within(screen.getByRole('dialog', { name: 'Switch apps' }));
  expect(menu.getAllByRole('link').map(link => link.textContent)).toEqual(['CRM', 'Lookup', 'Documents', 'Operations Center']);
  fireEvent.click(menu.getByRole('button', { name: 'VI' }));
  expect(menu.getAllByRole('link').map(link => link.textContent)).toEqual(['CRM', 'Tra cứu', 'Hồ sơ chứng từ', 'Trung tâm điều hành']);
});

it('mở trực tiếp bốn ứng dụng khác từ CRM và đóng bằng Escape', () => {
  dungLen();
  const button = screen.getByRole('button', { name: 'Ứng dụng' });
  fireEvent.click(button);
  const menu = within(screen.getByRole('dialog', { name: 'Chuyển ứng dụng' }));
  for (const link of menu.getAllByRole('link')) {
    expect(within(link).getByAltText('').getAttribute('src')).toBeTruthy();
  }
  expect(menu.getAllByRole('link').map(link => link.getAttribute('href'))).toEqual([
    'https://office.felixhome.tech/',
    'https://tracuu.felixhome.tech/',
    'https://docs.felixhome.tech/',
    'https://reports.felixhome.tech/',
  ]);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(button.getAttribute('aria-expanded')).toBe('false');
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

  it('ẩn Quản trị trên header CRM kể cả với Admin', () => {
    state.role = 'master_admin';
    dungLen();
    expect(screen.queryByRole('button', { name: 'Quản trị' })).toBeNull();
    cleanup();
    state.role = 'user_admin';
    dungLen();
    expect(screen.queryByRole('button', { name: 'Quản trị' })).toBeNull();
  });
});
