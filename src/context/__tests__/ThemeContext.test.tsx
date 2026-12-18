// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../ThemeProvider';
import { useTheme } from '../ThemeContext';

function Switch() {
  const { theme, toggleTheme } = useTheme();
  return <button onClick={toggleTheme}>{theme}</button>;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove('light', 'dark');
});

it('mặc định sáng và giữ lựa chọn tối khi mở lại', () => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: store.get.bind(store), setItem: store.set.bind(store) });
  const view = <ThemeProvider><Switch /></ThemeProvider>;
  render(view);
  expect(document.documentElement.classList.contains('light')).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'light' }));
  cleanup();
  render(view);
  expect(document.documentElement.classList.contains('dark')).toBe(true);
});
