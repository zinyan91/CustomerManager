import { expect, it } from 'vitest';
import { previewResults } from '../previewResults';
import { resultOverview } from '../resultOverview';
import { trendReport, trendPeriods } from '../trends';

it('so sánh thứ Hai với thứ Sáu và không dồn ngày thiếu sang ngày sau', () => {
  const view = previewResults('2026-12-17');
  expect(trendReport(view, 'week').charts[0].bars.map(b => b.delta)).toEqual([9.4,14.5,42.4,-5.1,null]);
  view.sheet.columns = view.sheet.columns.filter(c => c.id !== '2026-12-15');
  expect(trendReport(resultOverview(view.sheet), 'week').charts[0].bars.map(b => b.delta)).toEqual([9.4,null,null,-5.1,null]);
});
it('giữ thứ tự tháng, không bù tháng thiếu, ưu tiên chỉ tiêu được chọn', () => {
  const view = previewResults('2026-12-16');
  const year = trendReport(view, 'year', 'the');
  expect(year.charts[0].id).toBe('the');
  expect(year.charts[0].bars).toHaveLength(12);
  expect(year.charts[0].bars.slice(8).map(b => b.delta)).toEqual([null,62,56,27]);
  expect(trendReport(view, 'month').charts[0].bars.map(b => b.delta)).toEqual([null,null,66.3,null,null]);
  expect(trendPeriods(['2026-12-14','2026-12-16','2026-12-09'], 'week')).toEqual(['2026-12-16','2026-12-09']);
});
