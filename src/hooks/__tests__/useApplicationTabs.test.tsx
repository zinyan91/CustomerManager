// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

vi.mock('../../context/ModulesContext', () => ({
  useModules: () => ({
    allowed: ['credit', 'deposit', 'rates', 'dispatch', 'storage', 'inventory', 'quiz', 'tools'],
    disabledFeatures: [],
  }),
}));

import { useApplicationTabs } from '../useApplicationTabs';

function renderTabsAt(path: string) {
  const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
  );
  return renderHook(() => useApplicationTabs('office'), { wrapper });
}

describe('useApplicationTabs — xử lý dấu / cuối đường dẫn', () => {
  it('khớp đúng tab đang mở dù đường dẫn có dấu / thừa ở cuối', () => {
    const { result: blogSlash } = renderTabsAt('/blog/');
    expect(blogSlash.current.active).toBe('blog');
    expect(blogSlash.current.settings).toBe(false);

    const { result: multiSlash } = renderTabsAt('/dispatches///');
    expect(multiSlash.current.active).toBe('dispatches');
  });

  it('khớp đúng trang cài đặt và trang gốc khi có dấu / cuối', () => {
    const { result: settingsSlash } = renderTabsAt('/settings/');
    expect(settingsSlash.current.settings).toBe(true);
    expect(settingsSlash.current.active).toBeUndefined();

    const { result: root } = renderTabsAt('/');
    expect(root.current.active).toBe('dispatches');
  });
});
