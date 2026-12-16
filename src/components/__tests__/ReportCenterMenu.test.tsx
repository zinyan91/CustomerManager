// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { ReportCenterMenu } from '../reports/ReportCenterMenu';
import { reportTabs } from '../../lib/reportTabs';

afterEach(cleanup);

describe('Menu Trung tâm báo cáo', () => {
  it('mở và thu gọn bảy liên kết, chọn đúng từng mục', () => {
    render(<MemoryRouter initialEntries={['/dashboard']}><ReportCenterMenu /></MemoryRouter>);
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
      render(<MemoryRouter initialEntries={['/hub/reports?tab=' + tab]}><ReportCenterMenu /></MemoryRouter>);
      expect(screen.getByRole('link', { name: label }).getAttribute('aria-current')).toBe('page');
    });
});
