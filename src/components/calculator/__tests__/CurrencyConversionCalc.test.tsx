// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CalculatorView } from '../../views/CalculatorView';
import { fetchCurrencyRates } from '../../../lib/api/currencyRatesApi';

vi.mock('../Tool1LoanScheduleCalc', () => ({ Tool1LoanScheduleCalc: () => null }));
vi.mock('../../../lib/api/currencyRatesApi', () => ({ fetchCurrencyRates: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it('mỗi dòng giữ số tiền riêng và dùng tỷ giá của chính đồng đó để đổi sang VNĐ', async () => {
  vi.mocked(fetchCurrencyRates).mockResolvedValue({
    USD: { rate: 1 / 25_000, date: '2026-12-04' },
    JPY: { rate: 1 / 160, date: '2026-12-04' },
  });
  render(<CalculatorView />);
  fireEvent.click(screen.getByRole('button', { name: /Ngoại tệ/i }));
  const usd = await screen.findByRole<HTMLInputElement>('textbox', { name: /USD/ });
  const jpy = screen.getByRole<HTMLInputElement>('textbox', { name: /JPY/ });
  fireEvent.change(usd, { target: { value: '100' } });
  await waitFor(() => expect(screen.getByText(/2[., ]500[., ]000 VNĐ/)).toBeTruthy());
  expect(jpy.value).toBe('');
  expect(screen.getByRole<HTMLInputElement>('textbox', { name: /NGN/ }).value).toBe('');
  fireEvent.change(jpy, { target: { value: '100' } });
  expect(screen.getByText(/16[., ]000 VNĐ/)).toBeTruthy();
  expect(screen.getByText(/2[., ]500[., ]000 VNĐ/)).toBeTruthy();
  expect(usd.value).toBe('100');
});
