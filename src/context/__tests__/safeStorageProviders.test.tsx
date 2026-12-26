// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ThemeProvider } from '../ThemeProvider';
import { ThemeContext } from '../ThemeContext';
import { LanguageProvider } from '../LanguageProvider';
import { LanguageContext } from '../LanguageContext';

const originalLocalStorage = Object.getOwnPropertyDescriptor(window, 'localStorage');

function mockThrowingLocalStorage() {
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => { throw new Error('SecurityError'); },
      setItem: () => { throw new Error('QuotaExceededError'); },
      removeItem: () => { throw new Error('SecurityError'); },
      clear: () => { throw new Error('SecurityError'); },
      key: () => null,
      length: 0,
    },
  });
}

afterEach(() => {
  cleanup();
  if (originalLocalStorage) {
    Object.defineProperty(window, 'localStorage', originalLocalStorage);
  }
});

describe('ThemeProvider & LanguageProvider — an toàn khi localStorage ném lỗi', () => {
  it('ThemeProvider rơi về light thay vì crash khi localStorage bị chặn', () => {
    mockThrowingLocalStorage();
    const Probe = () => {
      const ctx = React.useContext(ThemeContext);
      return <span data-testid="theme">{ctx?.theme}</span>;
    };
    render(<ThemeProvider><Probe /></ThemeProvider>);
    expect(screen.getByTestId('theme').textContent).toBe('light');
  });

  it('LanguageProvider rơi về vi thay vì crash khi localStorage bị chặn', () => {
    mockThrowingLocalStorage();
    const Probe = () => {
      const ctx = React.useContext(LanguageContext);
      return <span data-testid="lang">{ctx?.lang}</span>;
    };
    render(<LanguageProvider><Probe /></LanguageProvider>);
    expect(screen.getByTestId('lang').textContent).toBe('vi');
  });
});
