// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { RateQuoteView } from '../../components/views/RateQuoteView';
import { useRateQuoteController } from '../useRateQuoteController';
import { printHtmlDoc } from '../../lib/printHtmlDoc';

vi.mock('../../components/rate/RateProgramAdminPanel', () => ({ RateProgramAdminPanel: () => null }));
vi.mock('../../lib/utils', async importOriginal => ({
  ...await importOriginal<typeof import('../../lib/utils')>(),
  todayIso: () => '2026-12-15',
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ isAdmin: false }) }));
vi.mock('../../lib/printHtmlDoc', () => ({ printHtmlDoc: vi.fn(() => true) }));
vi.mock('../../lib/api', () => {
  const next = {
    Id: 2, Name: 'Biểu mới', DocumentNumber: '3743/2026/TB-TGĐ (ngắn hạn)', Kind: 'cho_vay_ngan_han',
    EffectiveFrom: '2026-12-16', SourceVerified: true,
  };
  return {
    fetchRateProgramsAPI: async () => [
      { ...next, Id: 1, Name: 'Biểu cũ', DocumentNumber: '3177', EffectiveFrom: '2026-11-02', EffectiveTo: '2026-12-15' },
      next, { ...next, Id: 3, SourceVerified: false }, { ...next, Id: 4, Kind: 'cho_vay_trung_dai_han' },
    ],
    fetchRateProgramTiersAPI: async () => [
      { Id: 1, ProgramId: 1, Label: 'Cũ', RateAnnual: 0.099 },
      { Id: 2, ProgramId: 2, Label: 'Mới', RateAnnual: 0.094, MinFeeRatio: 0.008 },
    ],
    fetchRateProgramPrepaymentFeesAPI: async () => [{ ProgramId: 2, YearFrom: 1, FeeRatio: 0 }],
    fetchRateProgramConditionsAPI: async () => [
      { ProgramId: 1, Content: 'Điều kiện cũ' }, { Id: 2, ProgramId: 2, Heading: 'Phong tỏa CASA', Content: 'Ký cam kết BM01' },
      { Id: 3, ProgramId: 2, Heading: 'Doanh số phí', Content: 'Phí đã thanh toán' },
    ],
    fetchRateProgramFeeOptionsAPI: async () => [],
    fetchDepositRateAuthoritiesAPI: async () => [],
    updateRateProgramTierAPI: vi.fn(),
  };
});

afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('xuất biểu sắp hiệu lực mà không đổi biểu tính hoặc ngày áp dụng', async () => {
  const { result } = renderHook(useRateQuoteController);
  act(() => result.current.setOnDate('2026-12-15'));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.sheetPrograms.map(p => p.Id)).toEqual([1, 2]);
  expect(result.current.sheetInput?.program.Id).toBe(1);
  act(() => result.current.selectSheetProgram(2));
  expect(result.current.onDate).toBe('2026-12-15');
  expect(result.current.program?.Id).toBe(1);
  expect(result.current.selectedTier?.RateAnnual).toBe(0.099);
  expect(result.current.hasFeeContent).toBe(false);
  act(() => result.current.handleExportSheet());
  const html = vi.mocked(printHtmlDoc).mock.calls[0][0];
  for (const text of ['Biểu mới', '16/12/2026', '9,4%', '0,8%', 'Miễn phí', 'Phong tỏa CASA']) {
    expect(html).toContain(text);
  }
  expect(html).not.toMatch(/Biểu cũ|9,9%|Điều kiện cũ/);
  act(() => result.current.setOnDate('2026-12-14'));
  expect(result.current.sheetInput?.program.Id).toBe(1);
  act(() => result.current.setKind('cho_vay_trung_dai_han'));
  expect(result.current.program).toBeNull();
  expect(result.current.sheetPrograms.map(p => p.Id)).toEqual([4]);
  expect(result.current.sheetBlockers).toHaveLength(1);
});

it('chọn chương trình trên màn hình rồi mở bản in PDF', async () => {
  render(<RateQuoteView />);
  const select = await screen.findByRole('combobox', { name: 'Chương trình xuất' });
  fireEvent.change(select, { target: { value: '2' } });
  expect(screen.getByText(/8[.,]000[.,]000 VNĐ/)).toBeTruthy();
  const casa = screen.getByRole('tab', { name: 'Phong tỏa CASA' });
  fireEvent.mouseDown(casa, { button: 0 });
  expect(casa.getAttribute('aria-selected')).toBe('true');
  expect(screen.getByText(/5[.,]000[.,]000 VNĐ/)).toBeTruthy();
  expect(screen.queryByText(/8[.,]000[.,]000 VNĐ/)).toBeNull();
  expect(screen.queryByText('Phí đã thanh toán')).toBeNull();
  fireEvent.change(screen.getByLabelText('Số tiền giải ngân (VND)'), { target: { value: '100000000' } });
  expect(screen.getByText(/2[.,]000[.,]000 VNĐ/, { selector: 'strong' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'XUẤT PDF' }));
  expect(vi.mocked(printHtmlDoc).mock.calls[0][0]).toContain('Chọn một trong hai điều kiện');
  expect(vi.mocked(printHtmlDoc).mock.calls[0][0]).toContain('Áp dụng từ 16/12/2026');
  expect(screen.getByRole('heading', { name: 'Biểu cũ' })).toBeTruthy();
});
