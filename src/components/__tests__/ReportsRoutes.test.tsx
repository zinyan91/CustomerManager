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
vi.mock('../reports/ReportsAiStudio', () => ({ ReportsAiStudio: () => <h1>AI Studio</h1> }));
afterEach(cleanup);

function open(path: string, role: 'master_admin' | 'user_admin') {
  const pages = reportPages(role);
  render(<MemoryRouter initialEntries={[path]}>
    <ReportsNavigation pages={pages} />
    <ReportsRoutes pages={pages} />
  </MemoryRouter>);
}

describe('Thanh bên và quyền truy cập báo cáo', () => {
  it('mở nhóm Quản trị đúng mục con khi vào từ liên kết sâu', () => {
    render(<MemoryRouter initialEntries={['/admin/modules']}>
      <ReportsNavigation pages={reportPages('master_admin')} />
    </MemoryRouter>);
    expect(screen.getByRole('button', { name: 'Quản trị' }).getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('link', { name: 'Cài đặt chức năng' }).getAttribute('aria-current')).toBe('page');
    expect(document.querySelectorAll('#admin-menu a')).toHaveLength(7);
  });
  it('chặn SRBO truy cập trực tiếp quản trị người dùng', () => {
    open('/admin/users', 'user_admin');
    expect(screen.getByRole('alert').textContent).toContain('Không tìm thấy');
  });
  describe.each(['master_admin', 'user_admin'] as const)('%s', role => {
    it('mở trực tiếp AI Studio', async () => {
      open('/ai-studio', role);
      expect(await screen.findByRole('heading', { name: 'AI Studio' })).toBeTruthy();
      expect(screen.getByRole('link', { name: 'AI Studio' }).getAttribute('aria-current')).toBe('page');
    });
    it.each([
      ['/admin/kpi', 'KPI team', 'Quản lý chỉ tiêu'],
      ['/admin/kpi/rbo', 'Tra cứu KPI RBO', 'Tra cứu chỉ tiêu KPI theo cấp bậc RBO'],
      ['/admin/business', 'Nhân sự kinh doanh', 'business'],
      ['/admin/transactions', 'Nhân sự quầy', 'transactions'],
    ])('mở đúng chức năng và đánh dấu mục hiện tại ở %s', async (path, label, content) => {
      open(path, role);
      expect(Boolean(screen.queryByText('Quản trị'))).toBe(role === 'master_admin');
      expect(screen.getByRole('button', { name: 'Nhân sự' }).getAttribute('aria-expanded')).toBe(path.startsWith('/admin/kpi') ? 'false' : 'true');
      expect(screen.getByRole('link', { name: 'AI Studio' }).getAttribute('href')).toBe('/ai-studio');
      expect(screen.getAllByRole('link')).toHaveLength(7);
      expect(screen.getByRole('link', { name: label }).getAttribute('aria-current')).toBe('page');
      expect(await screen.findByText(content)).toBeTruthy();
    });
  });
});
