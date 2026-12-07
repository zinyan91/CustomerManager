//@vitest-environment jsdom

import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import { Sidebar } from '../Sidebar';
import { LanguageProvider } from '../../context/LanguageContext';
import { translate } from '../../lib/i18n';

const modulesState = vi.hoisted(() => ({ allowed: null as string[] | null }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ can: () => false }) }));
vi.mock('../../context/ModulesContext', async () => {
  const { MODULE_IDS } = await import('../../lib/modules');
  return { useModules: () => ({ allowed: modulesState.allowed ?? [...MODULE_IDS], ready: true, error: null, reload: () => {} }) };
});

afterEach(() => {
  modulesState.allowed = null;
  cleanup();
});

function dungLen(duongDan = '/dashboard', isMasterAdmin = false) {
  return render(
    <MemoryRouter initialEntries={[duongDan]}>
      <LanguageProvider>
        <Routes>
          <Route path="*" element={<Sidebar isMasterAdmin={isMasterAdmin} />} />
        </Routes>
      </LanguageProvider>
    </MemoryRouter>
  );
}

const hrefs = (container: HTMLElement) => [...container.querySelectorAll('nav a')].map(a => a.getAttribute('href'));
const phanHe = (nhan: string) => screen.getByRole('button', { name: nhan });

describe('Sidebar gom phân hệ và màn con vào một cây', () => {
  it('phân hệ nhiều màn là nút mở/đóng, phân hệ một màn là liên kết thẳng', () => {
    dungLen();
    for (const nhan of ['Tổng quan', 'Tín dụng', 'Phân tích', 'Dự toán', 'Tra cứu']) {
      expect(phanHe(nhan).getAttribute('aria-expanded'), nhan).not.toBeNull();
    }
    for (const [nhan, href] of [['Công cụ tính toán', '/tools/calculators'], ['Hồ sơ chứng từ', '/hub/documents'], ['Quản lý văn thư', '/dispatches'], ['Kho lưu trữ', '/storage']]) {
      expect(screen.getByRole('link', { name: nhan }).getAttribute('href'), nhan).toBe(href);
    }
    expect(screen.queryByRole('link', { name: 'Cài đặt' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Quản trị' })).toBeNull();
  });

  it('chỉ mở phân hệ chứa màn hiện tại', () => {
    const { container } = dungLen('/customers');
    expect(phanHe('Tín dụng').getAttribute('aria-expanded')).toBe('true');
    expect(phanHe('Tổng quan').getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelectorAll('[role="group"]')).toHaveLength(1);
    const tinDung = within(screen.getByRole('group', { name: 'Tín dụng' }));
    expect(tinDung.getByRole('link', { name: translate('vi', 'nav.customers') }).getAttribute('aria-current')).toBe('page');
  });

  it('mở phân hệ khác thì đóng phân hệ đang mở, bấm lại thì đóng', () => {
    dungLen('/customers');
    fireEvent.click(phanHe('Tra cứu'));
    expect(screen.queryByRole('group', { name: 'Tín dụng' })).toBeNull();
    expect(within(screen.getByRole('group', { name: 'Tra cứu' })).getAllByRole('link').map(a => a.getAttribute('href')))
      .toEqual(['/hub/mdsdv', '/hub/card-fees', '/reference/service-fees', '/reference/blog', '/tools/rate-quote', '/hub/cof', '/hub/quiz']);
    fireEvent.click(phanHe('Tra cứu'));
    expect(screen.queryByRole('group')).toBeNull();
    expect(phanHe('Tra cứu').getAttribute('aria-expanded')).toBe('false');
  });

  it('phân hệ đang đóng vẫn đánh dấu là nơi chứa màn hiện tại', () => {
    dungLen('/customers');
    fireEvent.click(phanHe('Tín dụng'));
    expect(phanHe('Tín dụng').className).toContain('font-semibold');
    expect(phanHe('Tổng quan').className).not.toContain('font-semibold');
  });

  it('không còn hiện Quản trị trong Sidebar vì đã dời lên Header', () => {
    dungLen('/dashboard', false);
    expect(screen.queryByRole('button', { name: 'Quản trị' })).toBeNull();
    cleanup();
    dungLen('/dashboard', true);
    expect(screen.queryByRole('button', { name: 'Quản trị' })).toBeNull();
  });

  it('mục ứng với đường dẫn hiện tại được đánh dấu aria-current', () => {
    const { container } = dungLen('/storage');
    const dangMo = container.querySelectorAll('[aria-current="page"]');
    expect(dangMo).toHaveLength(1);
    expect(dangMo[0].getAttribute('href')).toBe('/storage');
  });
});

describe('Sidebar giữ ngữ cảnh khách hàng', () => {
  it('đang có khách thì mục màn hồ sơ trỏ tới đường lồng', () => {
    const { container } = dungLen('/customers/55/loans');
    expect(container.querySelector('a[href="/customers/55/collaterals"]')).toBeTruthy();
  });

  it('đang có khách thì mục ngoài phạm vi khách vẫn trỏ đường phẳng', () => {
    const { container } = dungLen('/customers/55/loans');
    fireEvent.click(phanHe('Phân tích'));
    const finance = within(screen.getByRole('group', { name: 'Phân tích' }));
    expect(finance.queryByRole('link', { name: 'Công cụ tính toán' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Công cụ tính toán' }).getAttribute('href')).toBe('/tools/calculators');
    expect(container.querySelector('a[href="/tools/business-plan"]')).toBeTruthy();
  });

  it('chưa có khách thì mọi mục trỏ đường phẳng', () => {
    const { container } = dungLen('/loans');
    expect(container.querySelector('a[href="/collaterals"]')).toBeTruthy();
    expect(container.querySelector('a[href^="/customers/"]')).toBeNull();
  });

  it('ở đường lồng thì mục sáng là màn đó, không phải mục Khách hàng', () => {
    const { container } = dungLen('/customers/55/loans');
    const dangMo = container.querySelectorAll('[aria-current="page"]');
    expect(dangMo.length).toBe(1);
    expect(dangMo[0].getAttribute('href')).toBe('/customers/55/credit-contracts');
  });

  it('ở /customers thì mục Khách hàng sáng', () => {
    const { container } = dungLen('/customers');
    const dangMo = container.querySelectorAll('[aria-current="page"]');
    expect(dangMo.length).toBe(1);
    expect(dangMo[0].getAttribute('href')).toBe('/customers');
  });
});

describe('Sidebar mobile drawer behavior', () => {
  function drawer(onClose: () => void) {
    return render(
      <MemoryRouter>
        <LanguageProvider>
          <Sidebar isOpenMobile={true} onCloseMobile={onClose} />
        </LanguageProvider>
      </MemoryRouter>
    );
  }

  it('renders mobile header, close button and backdrop when isOpenMobile=true', () => {
    const onClose = vi.fn();
    drawer(onClose);
    expect(screen.getByText('Menu Hệ Thống')).toBeTruthy();
    fireEvent.click(screen.getByLabelText(translate('vi', 'header.closeMenu')));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('clicking backdrop calls onCloseMobile', () => {
    const onClose = vi.fn();
    const { container } = drawer(onClose);
    fireEvent.click(container.querySelector('div[aria-hidden="true"]')!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('pressing Escape calls onCloseMobile', () => {
    const onClose = vi.fn();
    drawer(onClose);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('clicking a link calls onCloseMobile, opening a section does not', () => {
    const onClose = vi.fn();
    const { container } = drawer(onClose);
    fireEvent.click(phanHe('Tín dụng'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(container.querySelector('nav a')!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('Sidebar lọc theo module của tài khoản', () => {
  it('tài khoản chỉ có Văn thư chỉ thấy Văn thư trên Sidebar', () => {
    modulesState.allowed = ['dispatch'];
    const { container } = dungLen('/dispatches');
    expect(hrefs(container)).toEqual(['/dispatches']);
    expect(container.querySelectorAll('nav button')).toHaveLength(0);
  });

  it('phân hệ không còn màn nào thì bỏ cả mục lớn', () => {
    modulesState.allowed = ['dispatch'];
    dungLen('/dispatches');
    expect(screen.queryByRole('button', { name: 'Phân tích' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Tín dụng' })).toBeNull();
  });

  it('tài khoản không có module nào thì Sidebar không có đường dẫn nào', () => {
    modulesState.allowed = [];
    const { container } = dungLen('/settings');
    expect(hrefs(container)).toEqual([]);
  });
});
