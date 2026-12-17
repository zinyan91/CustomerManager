// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CalculatorView } from '../../views/CalculatorView';
import { fetchCurrencyHistory, fetchCurrencyRates } from '../../../lib/api/currencyRatesApi';

vi.mock('../Tool1LoanScheduleCalc', () => ({ Tool1LoanScheduleCalc: () => null }));
vi.mock('../../../lib/api/currencyRatesApi', () => ({
  fetchCurrencyRates: vi.fn(),
  fetchCurrencyHistory: vi.fn(),
}));
vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('recharts')>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  };
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it('quy đổi hai chiều, xem biểu đồ biến động, hai bảng đối xứng và bảng 35 ngoại tệ không có ô nhập từng dòng', async () => {
  vi.mocked(fetchCurrencyRates).mockResolvedValue({
    USD: { rate: 1 / 25_000, date: '2026-12-04' },
    EUR: { rate: 1 / 27_000, date: '2026-12-04' },
    JPY: { rate: 1 / 160, date: '2026-12-04' },
  });
  vi.mocked(fetchCurrencyHistory).mockResolvedValue([
    { date: '2026-11-10', rate: 24_800 },
    { date: '2026-12-04', rate: 25_000 },
  ]);

  await import('../CurrencyConversionCalc');
  render(<CalculatorView />);
  fireEvent.click(screen.getByRole('button', { name: /Ngoại tệ/i }));

  const amountInput = await screen.findByLabelText<HTMLInputElement>('Số tiền quy đổi', {}, { timeout: 4000 });
  expect(amountInput.value).toBe('100');
  await waitFor(() => expect(screen.getAllByText(/2[., ]500[., ]000 VNĐ/).length).toBeGreaterThanOrEqual(1));

  // Không còn các ô nhập độc lập cho từng đồng
  expect(screen.queryByRole('textbox', { name: /JPY/ })).toBeNull();
  expect(screen.queryByRole('textbox', { name: /NGN/ })).toBeNull();

  // Biểu đồ biến động tỷ giá hiển thị thống kê và đổi được khoảng thời gian
  await waitFor(() => expect(screen.getByText('Biểu đồ biến động USD → VND')).toBeTruthy());
  expect(screen.getByText('Cao nhất')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: '3T' }));
  await waitFor(() => expect(vi.mocked(fetchCurrencyHistory)).toHaveBeenCalledTimes(2));

  // Đảo chiều từ VNĐ sang USD
  fireEvent.click(screen.getByRole('button', { name: 'Đảo chiều quy đổi' }));
  fireEvent.change(amountInput, { target: { value: '50000' } });
  await waitFor(() => expect(screen.getAllByText(/2[., ]000 USD/).length).toBeGreaterThanOrEqual(1));

  // Tìm kiếm và bấm chọn đồng EUR trên bảng tỷ giá để nạp lên khung trên
  fireEvent.change(screen.getByLabelText('Tìm đồng tiền'), { target: { value: 'Euro' } });
  fireEvent.click(screen.getByRole('button', { name: /EUR/ }));
  expect(screen.getByLabelText<HTMLSelectElement>('Từ đồng tiền').value).toBe('EUR');
});
