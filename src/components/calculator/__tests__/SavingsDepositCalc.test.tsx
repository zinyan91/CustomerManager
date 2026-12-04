// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CalculatorView } from '../../views/CalculatorView';
import { fetchRateProgramsAPI, fetchRateProgramTiersAPI } from '../../../lib/api/rateQuoteApi';

vi.mock('../Tool1LoanScheduleCalc', () => ({ Tool1LoanScheduleCalc: () => null }));
vi.mock('../../../lib/api/rateQuoteApi', () => ({
  fetchRateProgramsAPI: vi.fn(),
  fetchRateProgramTiersAPI: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

async function openComparison() {
  render(<CalculatorView />);
  fireEvent.click(screen.getByRole('button', { name: /Gửi tiết kiệm/ }));
  fireEvent.click(screen.getByRole('button', { name: /So sánh hai ngân hàng/ }));
  await screen.findByRole('heading', { name: 'So sánh lãi tiết kiệm' });
  const date = screen.getByLabelText('Ngày gửi');
  fireEvent.change(date, { target: { value: '01/01/2026' } });
  fireEvent.blur(date);
  fireEvent.change(screen.getByLabelText('Số tiền gửi (VNĐ)'), { target: { value: '100000000' } });
  fireEvent.change(screen.getByLabelText(/Lãi suất ngân hàng B/), { target: { value: '5,5' } });
}

it('chọn mức lãi Vietbank từ chương trình đang hiệu lực ở ngày gửi và tính chênh lệch', async () => {
  const program = {
    Id: 1, Kind: 'huy_dong' as const, Name: 'Biểu cũ', DocumentNumber: '1',
    EffectiveFrom: '2025-12-01', AllowRateReduction: false, AllowPrepayFeeWaive: false, SourceVerified: true,
  };
  vi.mocked(fetchRateProgramsAPI).mockResolvedValue([
    program,
    { ...program, Id: 2, EffectiveFrom: '2026-01-01' },
    { ...program, Id: 3, EffectiveFrom: '2026-01-02' },
  ]);
  const tier = {
    Id: 10, ProgramId: 2, Label: '12 tháng', TenorMonths: 12,
    PayoutMode: 'cuoi_ky' as const, Channel: 'quay' as const, RateAnnual: 0.065, SortOrder: 1,
  };
  vi.mocked(fetchRateProgramTiersAPI).mockResolvedValue([
    tier,
    { ...tier, Id: 11, Channel: 'online', RateAnnual: 0.07 },
    { ...tier, Id: 12, PayoutMode: 'hang_thang', RateAnnual: 0.06 },
  ]);

  await openComparison();
  const toggle = screen.getByLabelText('Dùng biểu lãi Vietbank');
  fireEvent.click(toggle);
  await screen.findByRole('option', { name: /Online/ });
  expect(fetchRateProgramTiersAPI).toHaveBeenCalledWith([2]);
  fireEvent.change(screen.getByLabelText(/Lãi suất Vietbank/), { target: { value: '10' } });
  expect(screen.getByText('Vietbank trả lãi cao hơn')).toBeTruthy();
  expect(screen.getByText(/1[., ]000[., ]000 VNĐ/)).toBeTruthy();

  expect(screen.getByRole('option', { name: /Lãi hàng tháng/ })).toBeTruthy();
  fireEvent.change(screen.getByLabelText(/Lãi suất Vietbank/), { target: { value: '12' } });
  expect(screen.getAllByText('Tổng gốc và lãi', { selector: 'dt' })).toHaveLength(2);
  expect(screen.getByText(/^500[., ]000 VNĐ$/)).toBeTruthy();

  fireEvent.change(screen.getByLabelText('Kỳ hạn'), { target: { value: '6' } });
  expect(await screen.findByText(/Chưa có mức lãi Vietbank/)).toBeTruthy();
  expect(screen.queryByText('Chênh lệch tiền lãi')).toBeNull();

  fireEvent.click(toggle);
  fireEvent.change(screen.getByLabelText(/Lãi suất ngân hàng A/), { target: { value: '0' } });
  expect(screen.getByText('Ngân hàng B trả lãi cao hơn')).toBeTruthy();
});

it('hiện lỗi tải biểu lãi và cho phép quay lại nhập tay', async () => {
  vi.mocked(fetchRateProgramsAPI).mockRejectedValue({ message: 'Lỗi truy cập biểu lãi' });
  await openComparison();
  const toggle = screen.getByLabelText('Dùng biểu lãi Vietbank');
  fireEvent.click(toggle);
  expect((await screen.findByRole('alert')).textContent).toBe('Lỗi truy cập biểu lãi');
  fireEvent.click(toggle);
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  expect(screen.getByLabelText(/Lãi suất ngân hàng A/)).toBeTruthy();
});

it('tách bảng theo kênh và tô tất cả mức lãi cao nhất sau khi nhập 500 triệu', async () => {
  vi.mocked(fetchRateProgramsAPI).mockResolvedValue([{
    Id: 2, Kind: 'huy_dong', Name: 'Biểu gửi tiết kiệm', DocumentNumber: '2',
    EffectiveFrom: '2020-01-01', AllowRateReduction: false, AllowPrepayFeeWaive: false, SourceVerified: true,
  }]);
  const base = {
    Id: 10, ProgramId: 2, Label: '6 tháng', TenorMonths: 6,
    PayoutMode: 'cuoi_ky' as const, Channel: 'quay' as const, RateAnnual: 0.065, SortOrder: 1,
  };
  vi.mocked(fetchRateProgramTiersAPI).mockResolvedValue([
    { ...base, BalanceTierLabel: '100 triệu đồng ≤ Quy mô KH < 1 tỷ đồng' },
    { ...base, Id: 11, BalanceTierLabel: 'Quy mô KH < 100 triệu đồng' },
    { ...base, Id: 12, TenorMonths: 12, Channel: 'online', RateAnnual: 0.09 },
    { ...base, Id: 13, Channel: 'online', RateAnnual: 0.09 },
    { ...base, Id: 14, TenorMonths: 9, Channel: 'online', RateAnnual: 0.08 },
    { ...base, Id: 15, PayoutMode: 'tra_truoc', RateAnnual: 0.09,
      BalanceTierLabel: 'Tiết kiệm phong tỏa CASA · 100 triệu đồng ≤ Quy mô KH < 1 tỷ đồng' },
  ]);

  render(<CalculatorView />);
  fireEvent.click(screen.getByRole('button', { name: /Gửi tiết kiệm/ }));
  fireEvent.change(await screen.findByLabelText('Số tiền gửi (VNĐ)'), { target: { value: '500000000' } });
  const online = await screen.findByRole('table', { name: 'Online' });
  const counter = screen.getByRole('table', { name: 'Tại quầy' });
  const casa = screen.getByRole('table', { name: 'Tiết kiệm phong tỏa CASA' });
  expect(online.querySelectorAll('tbody tr')).toHaveLength(3);
  expect(online.querySelectorAll('tbody tr.bg-pos-soft')).toHaveLength(2);
  expect(counter.querySelectorAll('tbody tr.bg-pos-soft')).toHaveLength(1);
  expect(counter.querySelectorAll('tbody tr')).toHaveLength(1);
  expect(casa.querySelectorAll('tbody tr.bg-pos-soft')).toHaveLength(1);
  expect(casa.textContent).toContain('Lãnh lãi trước, phong tỏa đến đáo hạn');
  expect(document.querySelector('[data-kpi-hue]')).toBeNull();
  expect(screen.queryByText('Quy mô KH < 100 triệu đồng')).toBeNull();
  expect(screen.queryByLabelText('Kỳ hạn')).toBeNull();
});
