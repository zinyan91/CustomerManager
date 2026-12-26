import { describe, expect, it } from 'vitest';
import type { KqkdRow, KqkdSheet } from '../../../types/businessResult';
import { gapCompletion } from '../gapCompletion';
import { cellValue } from '../sheet';
import { resultOverview } from '../resultOverview';

it('GAP theo năm, không phụ thuộc thứ tự cột và không cộng mốc năm trước', () => {
  const data: KqkdSheet = {
    ...sheet,
    columns: [
      { id: 'p2', label: '24/12/2026', kind: 'value' },
      { id: 'old', label: '31/12/2025', kind: 'value' },
      { id: 'p1', label: '30/11/2026', kind: 'value' },
      { id: 'plan', label: 'KH 2026', kind: 'value' },
      { id: 'gap', label: 'GAP 2026', kind: 'gap', plan: 'plan' },
    ],
    rows: [row('stock', { p1: 50, p2: 80, old: 10, plan: 100 }),
      row('flow', { p1: 50, p2: 80, old: 10, plan: 100 }, { cumulative: true }),
      row('zero', { p1: 1, p2: 0, plan: 0 })],
  };
  const values = () => data.rows.map(r => cellValue(data, r, data.columns[4]));
  expect(values()).toEqual([20, -30, 0]);
  expect(gapCompletion(data, 'gap').map(p => p.percent)).toEqual([80, 130]);
  expect(resultOverview(data).metrics.map(m => m.percent)).toEqual([80, 130, null]);
  data.columns.push({ id: 'future', label: '01/01/2027', kind: 'value' });
  data.rows[0].values.future = 200;
  expect(values()).toEqual([20, -30, 0]);
});

const row = (id: string, values: KqkdRow['values'], extras: Partial<KqkdRow> = {}): KqkdRow =>
  ({ id, label: id, unit: 'triệu', sub: false, cumulative: false, values, ...extras });
const sheet: KqkdSheet = {
  title: '', subtitle: '', unitNote: '',
  columns: [
    { id: 'p1', kind: 'value', label: '01/2026' },
    { id: 'p2', kind: 'value', label: '02/2026' },
    { id: 'plan', kind: 'value', label: 'KH' },
    { id: 'gap', kind: 'gap', label: 'GAP', plan: 'plan' },
  ],
  rows: [
    row('stock', { p1: 40, p2: 60, plan: 100 }),
    row('flow', { p1: 40, p2: 80, plan: 100 }, { cumulative: true }),
    row('negative', { p2: -15, plan: 30 }),
    row('zeroActual', { p2: 0, plan: 30 }),
    row('missingRow', { p2: null, plan: 100 }),
    row('zeroPlan', { p2: 1, plan: 0 }),
    row('missingPlan', { p2: 1, plan: null }),
    row('hidden', { p2: 100, plan: 80 }, { hidden: true }),
    row('detail', { p2: 100, plan: 80 }, { sub: true }),
  ],
};

describe('tỷ lệ hoàn thành GAP', () => {
  it('dùng cùng số thực hiện với GAP, giữ 0, giá trị âm và mức vượt kế hoạch', () => {
    expect(gapCompletion(sheet, 'gap').map(p => [p.id, p.actual, p.plan, p.gap, p.percent])).toEqual([
      ['stock', 60, 100, 40, 60],
      ['flow', 120, 100, -20, 120],
      ['negative', -15, 30, 45, -50],
      ['zeroActual', 0, 30, 30, 0],
    ]);
  });

  it('tính theo đúng cột kế hoạch được chọn và bỏ dòng thiếu số', () => {
    const next = {
      ...sheet,
      columns: [...sheet.columns, { id: 'other', kind: 'value' as const, label: 'KH khác' },
        { id: 'gapOther', kind: 'gap' as const, label: 'GAP khác', plan: 'other' }],
      rows: [row('one', { p2: 60, plan: 100, other: 80 })],
    };
    expect(gapCompletion(next, 'gapOther')[0].percent).toBe(75);
    expect(gapCompletion(next, 'missing')).toEqual([]);
  });
});
