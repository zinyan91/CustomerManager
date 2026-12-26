import { expect, it } from 'vitest';
import { departmentKpi, type TeamMonth } from '../departmentKpi';
import type { KpiDefinition } from '../../types/kpi';

const month = '2026-11';
const loan: KpiDefinition = { Code: 'net_loan', Name: 'Tăng ròng cho vay', Unit: 'VND', Aggregation: 'flow', SortOrder: 1 };

function source(id: string, actual: number, target: number, metric = loan.Code): TeamMonth {
  const batch = { Id: id, PeriodId: id, Revision: 2, DataAsOf: '2026-11-25', SourceName: '', Rows: 1, PublishedAt: '' };
  return {
    teamId: id, periods: [{ TeamId: id, Id: id, Month: month + '-01', Status: 'open' }],
    batches: [{ ...batch, Id: 'old', Revision: 1 }, batch],
    memberships: [{ UserId: id, EffectiveFrom: '2026-05-01', EffectiveTo: null }],
    observations: [{ BatchId: id, UserId: id, MetricCode: metric, Amount: actual },
      { BatchId: 'old', UserId: id, MetricCode: metric, Amount: 999 }],
    teamTargets: [{ PeriodId: id, MetricCode: metric, Amount: target, Version: 1 }],
  };
}

it('tổng phòng dùng số tháng của bản mới nhất, không lấy trung bình phần trăm', () => {
  const a = source('a', -20, 100);
  const b = source('b', 220, 300);
  expect(departmentKpi([a, b], [loan], month)[0]).toMatchObject({ actual: 200, target: 400, completion: 50 });
  expect(departmentKpi([b, a], [loan], month)).toEqual(departmentKpi([a, b], [loan], month));
  expect(departmentKpi([a, b], [loan], '2026-12')[0].completion).toBeNull();
  expect(departmentKpi([a, { ...b, teamTargets: [] }], [loan], month)[0].reason).toBe('Thiếu kế hoạch');
  expect(departmentKpi([a, { ...b, observations: [] }], [loan], month)[0].completion).toBeNull();
  expect(departmentKpi([a, a], [loan], month)[0].reason).toBe('Trùng thành viên');
});

it('quy mô chỉ lấy số tại cùng mốc, không cộng dồn các tháng', () => {
  const stock = { ...loan, Code: 'loan_balance', Name: 'Quy mô dư nợ', Aggregation: 'stock' as const };
  const a = source('a', 120, 200, stock.Code);
  const b = source('b', 0, 100, stock.Code);
  a.periods.push({ ...a.periods[0], Month: '2026-10-01', Id: 'oct' });
  a.batches.push({ ...a.batches[1], Id: 'oct', PeriodId: 'oct', DataAsOf: '2026-10-31' });
  a.observations.push({ ...a.observations[0], BatchId: 'oct', Amount: 800 });
  expect(departmentKpi([a, b], [stock], month)[0].completion).toBe(40);
  b.batches[1].DataAsOf = '2026-11-24';
  expect(departmentKpi([a, b], [stock], month)[0].reason).toBe('Khác mốc dữ liệu');
});

it.each(['credit_cards', 'new_customers'])('không cộng %s khi không thể loại trùng', code => {
  const metric = { ...loan, Code: code, Unit: 'count' as const };
  const a = source('a', 2, 5, code);
  const b = source('b', 3, 5, code);
  expect(departmentKpi([a, b], [metric], month)[0].reason).toMatch(/loại trùng/);
  b.observations[0].Amount = 0;
  expect(departmentKpi([a, b], [metric], month)[0].completion).toBe(20);
});

it('không cộng số bình quân, lũy kế, sai đơn vị hoặc mã chưa có quy tắc', () => {
  const a = source('a', 2, 5);
  for (const definition of [{ ...loan, Name: 'CASA bình quân' }, { ...loan, Name: 'Dư nợ lũy kế' },
    { ...loan, Unit: 'count' as const }, { ...loan, Code: 'other' }]) {
    expect(departmentKpi([a], [definition], month)[0].completion).toBeNull();
  }
});
