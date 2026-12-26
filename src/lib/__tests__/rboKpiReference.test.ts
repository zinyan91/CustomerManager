import { memberTargets } from '../memberTargets';
import { describe, expect, it } from 'vitest';
import { KPI_CAMPAIGN_3175 } from '../kpiCampaigns';
import { calculateKpiForecast, createKpiForecastInputs } from '../kpiForecast';
import { RBO_KPI_RANKS, RBO_KPI_REFERENCE } from '../rboKpiReference';

it('ghép theo ID và lấy đủ bảy chỉ tiêu đúng cột của từng cấp', () => {
  const members = RBO_KPI_RANKS.map(rank => ({ UserId: rank, FullName: 'Trùng tên' }));
  const accounts = members.map(({ UserId }, i) => ({ id: UserId, role: 'user' as const, rboLevel: i + 1 }));
  const rows = memberTargets(members, accounts.reverse(), []);
  expect(rows).toHaveLength(6);
  rows.forEach(({ rank, metrics }, i) => {
    expect(rank).toBe(RBO_KPI_RANKS[i]);
    expect(metrics.map(({ label, unit, value }) => ({ label, unit, value }))).toEqual(RBO_KPI_REFERENCE.map(({ label, unit, targets }) => ({ label, unit, value: targets[i] })));
  });
});

it('không suy đoán cấp khi thiếu tài khoản, sai cấp hoặc là SRBO', () => {
  const accounts = [null, 0, 2.5, 7, 3].map((rboLevel, i) => ({
    id: String(i), role: i === 4 ? 'user_admin' as const : 'user' as const, rboLevel,
  }));
  const members = [...accounts, { id: 'missing' }].map(({ id }) => ({ UserId: id, FullName: id }));
  expect(memberTargets(members, accounts, [])).toEqual([]);
});

const METRIC_IDS = [
  'netLoan',
  'netDeposit',
  'netCasa',
  'managedLoan',
  'fees',
  'activeCustomers',
  'cards',
] as const;

describe('RBO_KPI_REFERENCE', () => {
  it('khớp toàn bộ chỉ tiêu RBO1–RBO6 với kpiForecast (QĐ 1799) và kpiCampaigns (3175), bao gồm RBO5 = 34 KH active', () => {
    expect(RBO_KPI_REFERENCE).toHaveLength(METRIC_IDS.length);

    RBO_KPI_RANKS.forEach((rank, rankIndex) => {
      const inputs = createKpiForecastInputs();
      inputs.rank = rank;
      inputs.tenureMonths = 24;
      const forecast = calculateKpiForecast(inputs);
      const campaignTargets = KPI_CAMPAIGN_3175.policy[rank]!.targets;

      METRIC_IDS.forEach((metricId, metricIndex) => {
        const refValue = RBO_KPI_REFERENCE[metricIndex].targets[rankIndex];
        const forecastPlan = forecast.rows.find(row => row.id === metricId)?.plan;
        expect(refValue, `${rank}.${metricId} vs kpiForecast`).toBe(forecastPlan);
        expect(refValue, `${rank}.${metricId} vs KPI_CAMPAIGN_3175`).toBe(campaignTargets[metricId]);
      });
    });

    const activeRow = RBO_KPI_REFERENCE.find(row => row.label === 'Số lượng khách hàng active');
    expect(activeRow?.targets[4]).toBe(34);
  });
});

it('ngừng KPI RBO đúng kỳ cho một tài khoản, kể cả khi trùng tên và còn cấp trên tài khoản', () => {
  const people = ['a', 'b'].map(UserId => ({ UserId, FullName: 'Trùng tên' }));
  const users = people.map(m => ({ id: m.UserId, role: 'user' as const, rboLevel: 6 }));
  const staff = [{ userId: 'a', name: 'Trùng tên', code: '01', updatedAt: '', rboKpiEnd: '2027-01-01' }];
  const ids = (month: string) => memberTargets(people, users, staff, month).map(r => r.userId);
  expect(ids('2026-12-01')).toEqual(['a', 'b']);
  expect(ids('2027-01-01')).toEqual(['b']);
  expect(ids('2027-02')).toEqual(['b']);
  expect(ids('2026-10')).toEqual(['a', 'b']);
});
