// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { LanguageProvider } from '../../context/LanguageContext';
import { SidebarCollapseProvider } from '../../context/SidebarCollapseContext';
import type { ModuleId } from '../../lib/modules';
import { can, type AppRole } from '../../lib/permissions';
import { PrimaryRail } from '../PrimaryRail';
import { Sidebar } from '../Sidebar';
import { CommandPalette } from '../CommandPalette';
import { DedicatedWorkspaceHeader } from '../hub/DedicatedWorkspaceHeader';
import { LoanWorkspaceLayout } from '../views/LoanWorkspaceLayout';

vi.mock('../../lib/api', () => ({
  fetchCustomersAPI: async () => [
    { Id: 55, FullName: 'Khách vay mẫu', CifKh: '000000055' },
    { Id: 56, FullName: 'Khách gửi mẫu', CifKh: '000000056' },
    { Id: 57, FullName: 'Khách vay thứ hai', CifKh: '000000057' },
  ],
  fetchContractsByCustomerAPI: async () => [],
  fetchCreditContractsByCustomerAPI: async (id: number) => id === 55 ? [{ HdtdNumber: 'HDTD-MAU-55' }] : [],
}));
vi.mock('../../lib/api/customerClassificationApi', () => ({
  fetchCustomerClassificationAPI: async () => new Map([[55, { HasLoan: true }], [56, { HasDeposit: true }], [57, { HasLoan: true }]]),
}));
vi.mock('../../hooks/useCustomerContext', () => ({
  useCustomerContext: () => ({ customer: null, summary: null, loading: false, error: null }),
}));

const state = vi.hoisted(() => ({ allowed: null as ModuleId[] | null, role: 'master_admin' as AppRole }));
vi.mock('../../context/ModulesContext', async () => {
  const { MODULE_IDS } = await import('../../lib/modules');
  return { useModules: () => ({ allowed: state.allowed ?? MODULE_IDS, ready: true, error: null }) };
});
vi.mock('../../context/AuthContext', async () => {
  const { can } = await import('../../lib/permissions');
  return { useAuth: () => ({ can: (capability: Parameters<typeof can>[1]) => can(state.role, capability) }) };
});
vi.mock('../common/UserScopeSelector', () => ({ UserScopeSelector: () => null }));

function NavigationFixture({ search = false }: { search?: boolean }) {
  const location = useLocation();
  return <>
    <PrimaryRail isMasterAdmin={state.role === 'master_admin'} canViewDepartment={can(state.role, 'department.dashboard')} />
    <Sidebar isMasterAdmin={state.role === 'master_admin'} canViewDepartment={can(state.role, 'department.dashboard')} />
    <CommandPalette isOpen={search} onClose={() => {}} isMasterAdmin={state.role === 'master_admin'} canViewDepartment={can(state.role, 'department.dashboard')} />
    <output data-testid="destination">{location.pathname}</output>
    <section data-testid="existing-content">Nội dung chức năng giữ nguyên</section>
  </>;
}
function mount(path: string, search = false) {
  return render(<MemoryRouter initialEntries={[path]}><LanguageProvider><SidebarCollapseProvider><NavigationFixture search={search} /></SidebarCollapseProvider></LanguageProvider></MemoryRouter>);
}
beforeEach(() => { localStorage.setItem('cm_sidebar_collapsed', 'false'); });
afterEach(() => { state.allowed = null; state.role = 'master_admin'; localStorage.clear(); cleanup(); });

describe('workspace shell navigation', () => {
  it('shows one loan management entry while the credit contract tab is open', () => {
    mount('/customers/55/credit-contracts');
    const credit = within(screen.getByRole('group', { name: 'Tín dụng' }));
    expect(credit.queryByRole('link', { name: 'Hợp đồng tín dụng' })).toBeNull();
    const loans = credit.getByRole('link', { name: 'Quản lý khoản vay' });
    expect(loans.getAttribute('href')).toBe('/customers/55/credit-contracts');
    expect(loans.getAttribute('aria-current')).toBe('page');
    expect(credit.getAllByRole('link').slice(0, 2).map(link => link.textContent)).toEqual([
      'Danh sách khách hàng', 'Quản lý khoản vay',
    ]);
    const savings = credit.getByRole('link', { name: 'Huy động & Cầm cố' });
    expect(savings.getAttribute('href')).toBe('/savings-pledge');
    fireEvent.click(savings);
    expect(screen.getByTestId('destination').textContent).toBe('/savings-pledge');
  });

  it('mở HĐTD từ màn tiền gửi theo khách mà không mang CIF tiền gửi sang', () => {
    mount('/customers/56/savings-pledge');
    const credit = within(screen.getByRole('group', { name: 'Tín dụng' }));
    const loans = credit.getByRole('link', { name: 'Quản lý khoản vay' });
    expect(loans.getAttribute('href')).toBe('/credit-contracts');
    fireEvent.click(loans);
    expect(screen.getByTestId('destination').textContent).toBe('/credit-contracts');
  });

  it('dùng một bộ chọn ở khung trên, không trộn KH gửi và giữ khách khi đổi tab', async () => {
    render(
      <MemoryRouter initialEntries={['/customers/55/loans/12/schedule']}>
        <LanguageProvider>
          <Routes>
            <Route element={<LoanWorkspaceLayout />}>
              <Route path="/customers/:customerId/loans/:kunnId/schedule" element={<p>Lịch trả nợ</p>} />
              <Route path="/customers/:customerId/credit-contracts" element={<p>Danh sách hợp đồng</p>} />
              <Route path="/customers/:customerId/loans" element={<p>Danh sách khoản vay</p>} />
            </Route>
          </Routes>
        </LanguageProvider>
      </MemoryRouter>,
    );
    const loans = screen.getByRole('tab', { name: 'Quản lý khoản vay' });
    const schedule = screen.getByRole('tab', { name: 'Lịch trả nợ KUNN' });
    expect(screen.getAllByRole('tab').map(tab => tab.textContent)).toEqual(['Hợp đồng tín dụng', 'Quản lý khoản vay', 'Lịch trả nợ KUNN']);
    const contracts = screen.getByRole('tab', { name: 'Hợp đồng tín dụng' });
    const picker = await within(screen.getByTestId('thanh-ngu-canh')).findByRole('button', { name: 'Chọn KH vay' });
    expect(picker.textContent).toBe('Khách vay mẫu');
    const cif = screen.getByRole<HTMLInputElement>('textbox', { name: 'CIF KH' });
    expect(cif.value).toBe('000000055');
    expect(cif.readOnly).toBe(true);
    expect(schedule.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel').textContent).toBe('Lịch trả nợ');
    fireEvent.keyDown(schedule, { key: 'ArrowRight' });
    expect(contracts.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(contracts);
    expect(screen.getByRole('tabpanel').textContent).toBe('Danh sách hợp đồng');
    fireEvent.click(loans);
    expect(screen.getByRole('tabpanel').textContent).toBe('Danh sách khoản vay');
    fireEvent.click(screen.getByRole('button', { name: 'Chọn KH vay' }));
    expect(await screen.findByRole('button', { name: /Khách vay thứ hai/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Khách gửi mẫu/ })).toBeNull();
    expect(screen.queryByText('Hiện tất cả KH')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Khách vay thứ hai/ }));
    expect(screen.getByRole('button', { name: 'Chọn KH vay' }).textContent).toBe('Khách vay thứ hai');
    fireEvent.change(screen.getByRole('textbox', { name: 'Số HĐTD' }), { target: { value: 'HDTD-MAU-55' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tìm kiếm' }));
    expect(await screen.findByDisplayValue('000000055')).toBeTruthy();
  });

  it('excludes administration and settings from rail/sidebar while CommandPalette keeps admin search', () => {
    mount('/customers', true);
    const rail = screen.getByRole('navigation', { name: 'Phân hệ' });
    expect(document.querySelector('#app-sidebar a[href="/admin"]')).toBeNull();
    expect(document.querySelector('#app-sidebar a[href="/settings"]')).toBeNull();
    expect(within(rail).queryByRole('link', { name: 'Quản trị' })).toBeNull();
    expect(within(rail).queryByRole('link', { name: 'Cài đặt' })).toBeNull();
    fireEvent.change(screen.getByPlaceholderText('Tìm kiếm phân hệ, hợp đồng, khoản vay...'), { target: { value: 'Người dùng' } });
    fireEvent.keyDown(screen.getByPlaceholderText('Tìm kiếm phân hệ, hợp đồng, khoản vay...'), { key: 'Enter' });
    expect(screen.getByTestId('destination').textContent).toBe('/admin/users');
  });

  it.each(['user_admin', 'user'] as AppRole[])('hides administrative navigation and search entries for %s', role => {
    state.role = role;
    mount('/settings', true);
    expect(document.querySelector('nav[aria-label="Phân hệ"] a[href="/admin"]')).toBeNull();
    expect(document.querySelector('#app-sidebar a[href^="/admin"]')).toBeNull();
    fireEvent.change(screen.getByPlaceholderText('Tìm kiếm phân hệ, hợp đồng, khoản vay...'), { target: { value: 'Tổng quan phòng' } });
    expect(Boolean(screen.queryByRole('button', { name: /Tổng quan phòng/ }))).toBe(role === 'user_admin');
    fireEvent.change(screen.getByPlaceholderText('Tìm kiếm phân hệ, hợp đồng, khoản vay...'), { target: { value: 'Quản trị' } });
    expect(screen.getByText(/Không tìm thấy phân hệ tương ứng/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Người dùng/ })).toBeNull();
  });

  it('opens Reference directly and exposes its lookup tools, including rate quote, cost of funds, service fees and blog',()=>{
    mount('/dashboard');
    fireEvent.click(screen.getByRole('navigation',{name:'Phân hệ'}).querySelector('a[href="/hub/mdsdv"]')!);
    expect(screen.getByTestId('destination').textContent).toBe('/hub/mdsdv');
    const sidebar=screen.getByRole('group',{name:'Tra cứu'});
    expect([...sidebar.querySelectorAll('a')].map(link=>link.getAttribute('href'))).toEqual(['/hub/mdsdv','/hub/card-fees','/reference/service-fees','/reference/blog','/tools/rate-quote','/hub/cof','/hub/quiz']);
    expect(sidebar.querySelector('a[href="/hub"]')).toBeNull();
  });
  it('opens Team and KPI inside Overview in the sidebar without adding a rail entry', () => {
    mount('/dashboard');
    const rail = screen.getByRole('navigation', { name: 'Phân hệ' });
    expect(within(rail).queryByRole('link', { name: 'Team & KPI' })).toBeNull();
    const sidebar = screen.getByRole('group', { name: 'Tổng quan' });
    expect(within(sidebar).getAllByRole('link').map(link => link.textContent)).toEqual(['Tổng quan phòng', 'Team & KPI', 'Dự báo KPI', 'Báo cáo tiến độ']);
    fireEvent.click(within(sidebar).getByRole('link', { name: 'Team & KPI' }));
    expect(screen.getByTestId('destination').textContent).toBe('/team-kpi');
    expect(within(rail).getByRole('link', { name: 'Tổng quan' }).getAttribute('aria-current')).toBe('page');
    expect(document.querySelector('#app-sidebar [aria-current="page"]')?.getAttribute('href')).toBe('/team-kpi');
    fireEvent.click(within(sidebar).getByRole('link', { name: 'Dự báo KPI' }));
    expect(screen.getByTestId('destination').textContent).toBe('/kpi-forecast');
    expect(document.querySelector('#app-sidebar [aria-current="page"]')?.getAttribute('href')).toBe('/kpi-forecast');
    fireEvent.click(within(sidebar).getByRole('link', { name: 'Báo cáo tiến độ' }));
    expect(screen.getByTestId('destination').textContent).toBe('/loan-progress');
    expect(within(rail).queryByRole('link', { name: 'Báo cáo tiến độ' })).toBeNull();
    fireEvent.click(within(rail).getByRole('link', { name: 'Tổng quan' }));
    expect(screen.getByTestId('destination').textContent).toBe('/dashboard');
  });

  it.each(['master_admin', 'user_admin', 'user'] as const)('giữ cùng liên kết Tổng quan cho %s', role => {
    state.role = role;
    const { container } = mount('/dashboard');
    const rail = within(screen.getByRole('navigation', { name: 'Phân hệ' }));
    const mobileLink = container.querySelector('#app-sidebar a[href="/department-dashboard"]');
    expect(rail.queryByRole('link', { name: 'Tổng quan phòng' })).toBeNull();
    expect(mobileLink).toBeNull();
    const link = rail.getByRole('link', { name: 'Tổng quan' });
    fireEvent.click(link);
    expect(screen.getByTestId('destination').textContent).toBe('/dashboard');
    expect(link.getAttribute('aria-current')).toBe('page');
  });

  it.each(['master_admin', 'user_admin', 'user'] as const)('đặt Trung tâm báo cáo đúng vị trí cho %s', role => {
    state.role = role;
    mount('/dashboard');
    const rail = screen.getByRole('navigation', { name: 'Phân hệ' });
    const sidebar = screen.getByRole('group', { name: 'Tổng quan' });
    if (role === 'user') {
      expect(within(rail).queryByRole('link', { name: 'Trung tâm báo cáo' })).toBeNull();
      fireEvent.click(within(sidebar).getByRole('link', { name: 'Trung tâm báo cáo' }));
    } else {
      expect(within(sidebar).queryByRole('link', { name: 'Trung tâm báo cáo' })).toBeNull();
      const reports = within(rail).getByRole('link', { name: 'Trung tâm báo cáo' });
      fireEvent.click(reports);
      expect(reports.getAttribute('aria-current')).toBe('page');
    }
    expect(screen.getByTestId('destination').textContent).toBe('/hub/reports');
  });
  it.each([
    ['/hub/documents', 'Hồ sơ chứng từ'],
    ['/tools/business-plan', 'Phân tích'], ['/tools/calculators', 'Công cụ tính toán'],
    ['/tools/inventory', 'Dự toán'], ['/customers/55/loans', 'Tín dụng'],
    ['/dispatches', 'Quản lý văn thư'], ['/storage', 'Kho lưu trữ'],
  ])('marks the correct rail section at %s', (path, label) => {
    mount(path);
    const rail = screen.getByRole('navigation', { name: 'Phân hệ' });
    expect(within(rail).getByRole('link', { name: label }).getAttribute('aria-current')).toBe('page');
    expect(rail.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  });

  it('opens document management and storage as separate primary destinations', () => {
    mount('/storage');
    const rail = screen.getByRole('navigation', { name: 'Phân hệ' });
    expect(within(rail).getByRole('link', { name: 'Hồ sơ chứng từ' }).getAttribute('href')).toBe('/hub/documents');
    expect(within(rail).queryByRole('link',{name:'Tài liệu'})).toBeNull();
    expect(within(rail).getByRole('link',{name:'Quản lý văn thư'}).getAttribute('href')).toBe('/dispatches');
    expect(within(rail).getByRole('link',{name:'Kho lưu trữ'}).getAttribute('href')).toBe('/storage');
    expect(within(rail).queryByRole('button',{name:/menu phụ/})).toBeNull();
    fireEvent.click(within(rail).getByRole('link',{name:'Quản lý văn thư'}));
    expect(screen.getByTestId('destination').textContent).toBe('/dispatches');
    expect(within(rail).getByRole('link',{name:'Quản lý văn thư'}).getAttribute('aria-current')).toBe('page');
  });

  it('keeps record context while switching through the real sidebar links', () => {
    mount('/customers/55/loans');
    fireEvent.click(screen.getByRole('link', { name: 'Định giá TSĐB' }));
    expect(screen.getByTestId('destination').textContent).toBe('/customers/55/collaterals');
    expect(screen.getByTestId('existing-content').textContent).toBe('Nội dung chức năng giữ nguyên');
    expect(document.querySelector('#app-sidebar [aria-current="page"]')?.getAttribute('href')).toBe('/customers/55/collaterals');
  });

  it('opens a permitted finance entry rather than redirecting through a forbidden screen', () => {
    state.allowed = ['rates'];
    mount('/settings');
    const rail = screen.getByRole('navigation', { name: 'Phân hệ' });
    expect(within(rail).queryByRole('link', { name: 'Tín dụng' })).toBeNull();
    fireEvent.click(within(rail).getByRole('link', { name: 'Phân tích' }));
    expect(screen.getByTestId('destination').textContent).toBe('/hub/toi');
    const drawer = document.querySelector('#app-sidebar')!;
    expect(drawer.textContent).not.toContain('BCTC');
    expect(drawer.querySelector('a[href="/hub/cof"]')).toBeNull();
    fireEvent.click(within(rail).getByRole('link', { name: 'Tra cứu' }));
    expect(document.querySelector('#app-sidebar a[href="/hub/cof"]')).toBeTruthy();
  });

  it('finds Hub destinations through the same command menu', () => {
    mount('/customers/55/loans', true);
    const input = screen.getByPlaceholderText('Tìm kiếm phân hệ, hợp đồng, khoản vay...');
    fireEvent.change(input, { target: { value: 'bctc' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByTestId('destination').textContent).toBe('/hub/corporate-financial');
  });

  it('command menu preserves the selected customer for record destinations', () => {
    mount('/customers/55/loans', true);
    const input = screen.getByPlaceholderText('Tìm kiếm phân hệ, hợp đồng, khoản vay...');
    fireEvent.change(input, { target: { value: 'hợp đồng thế chấp' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByTestId('destination').textContent).toBe('/customers/55/mortgage-contracts');
  });

  it('opens navigation over a dedicated workspace without replacing its content', () => {
    render(<MemoryRouter initialEntries={['/dispatches']}><LanguageProvider><DedicatedWorkspaceHeader /><section data-testid="dispatch-content">Văn thư hiện tại</section></LanguageProvider></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Mở menu chức năng' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tín dụng' }));
    expect(screen.getByRole('link', { name: 'Danh sách khách hàng' })).toBeTruthy();
    expect(screen.getByTestId('dispatch-content').textContent).toBe('Văn thư hiện tại');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(document.querySelector('#app-sidebar')).toBeNull();
  });
});
