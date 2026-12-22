import { describe, expect, it } from 'vitest';
import { reportPages } from '../reportPages';

describe('Quyền trên trang báo cáo riêng', () => {
  it('tách KPI team, tra cứu RBO và phòng chat', () => {
    expect(reportPages('master_admin').map(p => p.path)).toEqual([
      '/dashboard', '/ai-studio', '/team-kpi', '/loan-progress', '/hub/reports', '/admin/kpi', '/admin/kpi/rbo', '/admin/business', '/admin/transactions', '/admin', '/chat',
    ]);
  });
  it('SRBO có đủ ba mục quản trị báo cáo như Admin', () => {
    expect(reportPages('user_admin')).toEqual(reportPages('master_admin').filter(page => page.id !== 'admin'));
  });
  it('RBO và tài khoản chưa xác định vai trò không có quyền', () => {
    expect(reportPages('user')).toEqual([]);
    expect(reportPages(null)).toEqual([]);
  });
});
