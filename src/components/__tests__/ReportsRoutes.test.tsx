// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { reportPages } from '../../lib/reportPages';
import { ReportsRoutes } from '../reports/ReportsRoutes';
import { ReportsNavigation } from '../reports/ReportsNavigation';

vi.mock('../views/AdminLoanOfficersView', () => ({
  AdminLoanOfficersView: ({ group }: { group: string }) => <div>{group}</div>,
}));
vi.mock('../views/AdminKpiDataView', () => ({ AdminKpiDataView: () => <div>Quản lý chỉ tiêu</div> }));
afterEach(cleanup);

function open(path: string, role: 'master_admin' | 'user_admin') {
  const pages = reportPages(role);
  render(<MemoryRouter initialEntries={[path]}>
    <ReportsNavigation pages={pages} />
    <ReportsRoutes pages={pages} />
  </MemoryRouter>);
}

describe('Thanh bên và quyền truy cập báo cáo', () => {
  it.each(['/admin/kpi', '/admin/business', '/admin/transactions'])('chặn SRBO mở trực tiếp %s', path => {
    open(path, 'user_admin');
    expect(screen.getAllByRole('link')).toHaveLength(3);
    expect(screen.queryByRole('region', { name: 'Quản trị' })).toBeNull();
    expect(screen.getByRole('alert').textContent).toContain('Chỉ Admin');
  });

  it.each([
    ['/admin/kpi', 'Dữ liệu KPI', 'Quản lý chỉ tiêu'],
    ['/admin/business', 'Nhân sự kinh doanh', 'business'],
    ['/admin/transactions', 'Nhân sự quầy', 'transactions'],
  ])('mở đúng chức năng và đánh dấu mục hiện tại cho Admin ở %s', async (path, label, content) => {
    open(path, 'master_admin');
    expect(screen.getAllByRole('link')).toHaveLength(6);
    expect(screen.getByRole('link', { name: label }).getAttribute('aria-current')).toBe('page');
    expect(await screen.findByText(content)).toBeTruthy();
  });
});
