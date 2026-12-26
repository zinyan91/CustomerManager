import { expect, it } from 'vitest';
import { kpiPeriodMembers } from '../kpiPeriodMembers';
import { memberTargets } from '../memberTargets';
import { forecastTemplate } from '../kpiForecastImport';

it('giữ đúng kỳ cũ và đủ sáu RBO từ tháng 1 theo giờ Việt Nam', () => {
  const start = '2026-12-31T17:00:00Z';
  const accounts = [1, 6, 3, 4, 5, 5, 5].map((rboLevel, i) => ({
    id: String(i), fullName: 'Trùng tên', role: 'user' as const, rboLevel,
  }));
  const history = accounts.map(({ id }, i) => ({
    UserId: id, MembershipId: id, TeamId: 'team', TeamRole: 'member' as const,
    EffectiveFrom: i < 2 ? '2026-10-20T11:56:09Z' : start, EffectiveTo: null,
  }));
  const staff = [{ userId: '1', code: 'old', name: 'Trùng tên', updatedAt: '', rboKpiEnd: '2027-01-01' }];
  const roster = (month: string) => {
    const members = kpiPeriodMembers(history, accounts, month);
    const cards = memberTargets(members, accounts, staff, month);
    const template = forecastTemplate(members, new Set(cards.map(row => row.userId)), [], month);
    expect(template.rows.map(row => row.UserId)).toEqual(cards.map(row => row.userId));
    return cards.map(row => row.rank);
  };
  expect(roster('2026-10-01')).toEqual(['RBO1', 'RBO6']);
  expect(roster('2026-12-01')).toEqual(['RBO1', 'RBO6']);
  expect(roster('2027-01-01')).toEqual(['RBO1', 'RBO3', 'RBO4', 'RBO5', 'RBO5', 'RBO5']);
  expect(roster('2027-02-01')).toEqual(roster('2027-01-01'));
  expect(kpiPeriodMembers([{ ...history[0], EffectiveTo: start }], accounts, '2027-01-01')).toEqual([]);
});
