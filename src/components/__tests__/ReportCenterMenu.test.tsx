// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { ReportsNavigation } from '../reports/ReportsNavigation';
import { reportPages } from '../../lib/reportPages';
import { reportTabs } from '../../lib/reportTabs';

afterEach(cleanup);

describe('Menu Trung tâm báo cáo', () => {
  it('chỉ mở một nhóm, kể cả khi đang ở trang con', () => {
    render(<MemoryRouter initialEntries={['/admin/users']}><ReportsNavigation pages={reportPages('master_admin')} /></MemoryRouter>);
    const button = (name: string) => screen.getByRole('button', { name });
    for (const name of ['Trung tâm báo cáo', 'Dữ liệu KPI', 'Nhân sự', 'Quản trị']) {
      fireEvent.click(button(name));
      expect(Array.from(document.querySelectorAll('button[aria-expanded=true]'))).toEqual([button(name)]);
    }
    fireEvent.click(button('Quản trị'));
    expect(document.querySelector('button[aria-expanded=true]')).toBeNull();
  });

  it('mở và thu gọn bảy liên kết, chọn đúng từng mục', () => {
    render(<MemoryRouter initialEntries={['/dashboard']}><ReportsNavigation pages={reportPages('master_admin').filter(page => page.id === 'center')} /></MemoryRouter>);
    const toggle = screen.getByRole('button', { name: 'Trung tâm báo cáo' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(screen.getAllByRole('link')).toHaveLength(7);
    for (const tab of reportTabs) {
      const link = screen.getByRole('link', { name: tab.label });
      expect(link.getAttribute('href')).toBe('/hub/reports?tab=' + tab.id);
      fireEvent.click(link);
      expect(link.getAttribute('aria-current')).toBe('page');
      expect(document.querySelectorAll('[aria-current=page]')).toHaveLength(1);
    }
    fireEvent.click(toggle);
    expect(screen.queryByRole('link')).toBeNull();
  });

  it.each([['summary', 'Báo cáo nợ'], ['alerts&alert=kunn', 'Theo dõi đến hạn'], ['unknown', 'Báo cáo nhanh kinh doanh']])(
    'mở đúng mục khi đi từ liên kết %s', (tab, label) => {
      render(<MemoryRouter initialEntries={['/hub/reports?tab=' + tab]}><ReportsNavigation pages={reportPages('master_admin').filter(page => page.id === 'center')} /></MemoryRouter>);
      expect(screen.getByRole('link', { name: label }).getAttribute('aria-current')).toBe('page');
    });
});

it('tìm báo cáo không dấu theo quyền và trở lại menu sau khi chọn', () => {
  render(<MemoryRouter initialEntries={['/dashboard']}><ReportsNavigation pages={reportPages('user_admin')} /></MemoryRouter>);
  const field = screen.getByRole('searchbox');
  fireEvent.change(field, { target: { value: 'nguoi dung' } });
  expect(screen.queryByRole('link', { name: 'Người dùng' })).toBeNull();
  fireEvent.change(field, { target: { value: 'bao cao no' } });
  fireEvent.click(screen.getByRole('link', { name: 'Báo cáo nợ' }));
  expect(screen.getByRole('link', { name: 'Báo cáo nợ' }).getAttribute('aria-current')).toBe('page');
  expect((field as HTMLInputElement).value).toBe('');
});
