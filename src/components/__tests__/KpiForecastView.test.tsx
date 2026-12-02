// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter, Navigate, Route, Routes } from 'react-router';
import { KpiForecastPanel } from '../kpiForecast/KpiForecastPanel';
import { KpiForecastView } from '../views/KpiForecastView';

afterEach(cleanup);

describe('màn dự báo KPI RBO, CSO', () => {
  it('để trống dữ liệu thực hiện khi mở màn hình', () => {
    render(<KpiForecastPanel />);
    expect(screen.getByLabelText('Khu vực làm việc').querySelectorAll('option')).toHaveLength(1);
    expect((screen.getByLabelText('Khu vực làm việc') as HTMLSelectElement).value).toBe('Khu vực 5');
    expect((screen.getByLabelText('Thâm niên chính thức (tháng)') as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText('Thực hiện Tăng ròng dư nợ') as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText('Thực hiện Số đẹp') as HTMLInputElement).value).toBe('');
    expect(screen.getByRole('rowheader', { name: 'TỔNG CỘNG' })).toBeTruthy();
    expect(screen.getAllByRole('rowheader').map(cell => cell.textContent?.trim())).toEqual([
      'Tăng ròng dư nợ',
      'Tăng ròng huy động CKH',
      'Tăng ròng CASA bình quân',
      'Quy mô dư nợ quản lý',
      'Doanh số phí',
      'Số đẹp',
      'Phi nhân thọ',
      'Nhân thọ',
      'Hủy Bảo hiểm',
      'Hoạt động tín dụng',
      'FX',
      'Dịch vụ tại quầy & NHĐT',
      'Số lượng thẻ tín dụng active',
      'Số lượng khách hàng active',
      'TỔNG CỘNG',
    ]);
  });

  it('đổi sang CSO thì dùng đúng bộ chỉ tiêu và cập nhật kết quả khi nhập số', () => {
    render(<KpiForecastPanel />);
    fireEvent.change(screen.getByLabelText('Cấp bậc'), { target: { value: 'CSO1' } });
    fireEvent.change(screen.getByLabelText('Thâm niên chính thức (tháng)'), { target: { value: '24' } });
    expect(screen.queryByText('Tăng ròng dư nợ')).toBeNull();
    expect(screen.getByText('Quy mô huy động CKH chăm sóc')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Thực hiện Tăng ròng huy động CKH'), { target: { value: '6400' } });
    const row = screen.getByRole('row', { name: /Tăng ròng huy động CKH/ });
    expect(row.textContent).toContain('100,00%');
  });

  it('cộng các cấu phần phí vào doanh số phí và điểm thực hiện', () => {
    render(<KpiForecastPanel />);
    const beautifulNumberInput = screen.getByLabelText('Thực hiện Số đẹp');
    expect(beautifulNumberInput.className).toContain('kpi-forecast-number-input');
    fireEvent.wheel(beautifulNumberInput);
    fireEvent.change(beautifulNumberInput, { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText('Thực hiện Phi nhân thọ'), { target: { value: '15' } });
    fireEvent.change(screen.getByLabelText('Thực hiện Hoạt động tín dụng'), { target: { value: '0,02' } });
    const row = screen.getByRole('row', { name: /Doanh số phí/ });
    expect(within(row).getByText('18,02')).toBeTruthy();
    expect(within(row).getByText('144,20')).toBeTruthy();
  });

  it('không định dạng lại giữa lúc đang gõ số', () => {
    render(<KpiForecastPanel />);
    const input = screen.getByLabelText('Thực hiện Tăng ròng dư nợ') as HTMLInputElement;

    fireEvent.change(input, { target: { value: '59000' } });
    expect(input.value).toBe('59000');

    fireEvent.blur(input);
    expect(input.value).toBe('59.000,00');
  });
});

describe('trang Dự báo KPI có hai tab', () => {
  const page = (path: string) => render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/kpi-forecast" element={<KpiForecastView />} />
        <Route path="/kpi-dot" element={<Navigate to="/kpi-forecast?tab=dot" replace />} />
      </Routes>
    </MemoryRouter>,
  );

  it('mặc định mở tab RBO, CSO; chuyển tab vẫn giữ số đã nhập', () => {
    page('/kpi-forecast');
    expect(screen.getByRole('heading', { name: 'Dự báo KPI' })).toBeTruthy();
    expect(screen.getAllByRole('tab').map(t => t.textContent)).toEqual(['Dự báo KPI RBO, CSO', 'KPI theo đợt']);
    const rbo = screen.getByRole('tabpanel', { name: 'Dự báo KPI RBO, CSO' });
    const tenure = within(rbo).getByLabelText('Thâm niên chính thức (tháng)') as HTMLInputElement;
    fireEvent.change(tenure, { target: { value: '24' } });

    fireEvent.click(screen.getByRole('tab', { name: 'KPI theo đợt' }));
    expect(screen.getByRole('tab', { name: 'KPI theo đợt' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.queryByRole('tabpanel', { name: 'Dự báo KPI RBO, CSO' })).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Dự báo KPI RBO, CSO' }));
    expect(tenure.value).toBe('24');
  });

  it('đường dẫn cũ /kpi-dot mở thẳng tab KPI theo đợt', () => {
    page('/kpi-dot');
    expect(screen.getByRole('tab', { name: 'KPI theo đợt' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel', { name: 'KPI theo đợt' })).toBeTruthy();
  });
});
