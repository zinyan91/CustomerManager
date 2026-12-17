import { expect, it } from 'vitest';
import { previewResults } from '../previewResults';

it('đối chiếu thẻ, cột tuần và ba tháng với ngày chốt mẫu', () => {
  const { metrics } = previewResults('2026-12-17');
  expect(metrics).toHaveLength(8);
  expect(metrics[0].week.map(p => p.delta)).toEqual([null, 14.5, 42.4, -5.1, null]);
  expect(metrics[0].weekTotal).toBe(51.8);
  expect(metrics[0].months.map(p => p.label)).toEqual(['T10', 'T11', 'T12']);
  expect(metrics[0].monthDelta).toBe(51.8);
  expect(metrics[0].actual).toBe(16853.2);
  expect(previewResults('2026-12-16').metrics[0].week[3].delta).toBeNull();
});
