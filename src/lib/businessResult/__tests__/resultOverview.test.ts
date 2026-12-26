import { expect, it } from 'vitest';
import { previewResults } from '../previewResults';
import { resultOverview } from '../resultOverview';
import { defaultKqkdSheet } from '../seed';
import { cellValue } from '../sheet';

it('xem kỳ cũ vẫn so với cuối năm mà không dùng số của ngày chốt tương lai', () => {
  const source = defaultKqkdSheet();
  const { sheet } = resultOverview(source, '2026-09-30');
  const annual = sheet.columns.find(c => c.id === 'diffYear');
  expect(annual).toMatchObject({ minuend: 'c20260930', subtrahend: 'c20251231' });
  expect(cellValue(sheet, sheet.rows[0], annual!)).toBe(357_080 - 459_954);
  expect(source.columns.find(c => c.id === 'diffYear')).toMatchObject({ minuend: 'c20261019' });
});

it('chọn ngày chốt thật, không tính ngày tương lai và không lấy mốc cột ghi đè cho KPI', () => {
  const { sheet } = previewResults('2026-12-17');
  sheet.columns.push({ kind: 'diff', label: '+/- tuần', id: 'old', minuend: '2026-12-15', subtrahend: '2026-12-14' });
  const result = resultOverview(sheet, '2026-12-16');
  expect(result.metrics[0]).toMatchObject({ actual: 16858.3, weekDelta: 66.3, monthDelta: 56.9, dayDelta: 42.4 });
  expect(result.metrics[0].week[3].delta).toBeNull();
  expect(result.sheet.columns.some(c => c.id === '2026-12-17')).toBe(false);
  expect(sheet.columns.some(c => c.id === '2026-12-17')).toBe(true);
});

it('giữ số 0, bỏ dòng ẩn, không lấy số cũ bù ngày thiếu và không chia kế hoạch 0', () => {
  const { sheet } = previewResults('2026-12-17');
  sheet.rows[0].hidden = true;
  sheet.rows[1].values.plan = 0;
  sheet.rows[1].values['2026-12-17'] = 0;
  sheet.rows[2].values['2026-12-17'] = null;
  const { metrics } = resultOverview(sheet);
  expect(metrics.some(m => m.id === 'huyDong')).toBe(false);
  expect(metrics[0]).toMatchObject({ actual: 0, percent: null });
  expect(metrics[1]).toMatchObject({ actual: null, dayDelta: null, gap: null });
});
