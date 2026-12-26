// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { KpiMembersProvider } from '../../context/KpiMembersProvider';
import { MemberTargetsPanel } from '../team/MemberTargetsPanel';
import { DepartmentKpiTable } from '../team/DepartmentKpiTable';
import type { KpiTargetsData } from '../../types/kpi';
import type { TeamMember } from '../../types/team';
import type { CurrentReport } from '../../hooks/useDepartmentKpi';

vi.mock('../../hooks/useStaffAccounts', () => ({
  useStaffAccounts: () => ({ users: ['a', 'b', 'c'].map(id => ({ id, role: 'user', rboLevel: 1 })) }),
}));
vi.mock('../../hooks/useLoanOfficerAdmin', () => ({
  useLoanOfficerAdmin: () => ({ officers: [
    { userId: 'a', position: 'pfc', level: 2 }, { userId: 'b', position: 'rbo_specialist', level: 5, rboKpiEnd: '2027-01-01' },
    { userId: 'c', position: 'pfc', level: null }, { userId: 'e', position: 'rbo_staff', level: null },
  ] }),
}));
vi.mock('../../lib/api/kpiObservationApi', () => ({
  fetchKpiMembershipHistory: async () => [{ UserId: 'd', EffectiveFrom: '2026-01-01', EffectiveTo: null }],
  fetchKpiBatches: async () => [{ Id: 'other', PeriodId: 'two', Revision: 1, DataAsOf: '2026-11-15' }],
  fetchKpiObservations: async () => [{ BatchId: 'other', UserId: 'd', MetricCode: 'net_loan', Amount: 200000000 }],
}));
vi.mock('../../lib/api/kpiTargetsApi', () => ({
  fetchKpiPeriods: async () => [{ Id: 'two', TeamId: 't2', Month: '2026-11-01' }],
  fetchKpiTargets: async () => ({ teamTargets: [{ PeriodId: 'two', MetricCode: 'net_loan', Amount: 300000000 }] }),
}));

afterEach(cleanup);

it('chỉ có thẻ RBO, đơn vị riêng, số phòng gồm cả PFC và team khác', async () => {
  const members: TeamMember[] = ['a', 'b', 'c', 'e'].map(UserId => ({
    UserId, FullName: UserId, MembershipId: UserId, TeamId: 't1', TeamRole: 'member', EffectiveFrom: '2026-01-01', EffectiveTo: null,
  }));
  const targets: KpiTargetsData = {
    periodId: 'one', periods: [{ Id: 'one', TeamId: 't1', Month: '2026-11-01', Status: 'open' }],
    definitions: [{ Code: 'net_loan', Name: 'Tăng ròng cho vay', Unit: 'VND', Aggregation: 'flow', SortOrder: 1 }],
    teamTargets: [{ PeriodId: 'one', MetricCode: 'net_loan', Amount: 100000000, Version: 1 }], memberTargets: [],
  };
  const report: CurrentReport = {
    teamTargets: targets.teamTargets, memberTargets: [], memberships: members,
    batches: [{ Id: 'batch', PeriodId: 'one', Revision: 1, DataAsOf: '2026-11-15', SourceName: '', PublishedAt: '', Rows: 4 }],
    observations: members.map(m => ({ UserId: m.UserId, BatchId: 'batch', MetricCode: 'net_loan', Amount: m.UserId === 'a' ? 40000000 : 0 })),
  };
  const teams = ['t1', 't2'].map(Id => ({ Id, Name: Id, CreatedAt: '2026-01-01', IsActive: true }));
  render(<>
    <KpiMembersProvider members={members} month={targets.periods[0].Month}>
      <MemberTargetsPanel targets={targets} observations={report.observations} />
    </KpiMembersProvider>
    <DepartmentKpiTable targets={targets} teams={teams} report={report} month="2026-11" />
  </>);
  const cards = screen.getAllByRole('article');
  expect(cards).toHaveLength(2);
  expect(cards.map(card => card.querySelector('h3')?.textContent)).toEqual(['b', 'e']);
  const first = within(cards[0]);
  expect(first.getByText(/RBO5/)).toBeTruthy();
  expect(first.getByRole('columnheader', { name: 'Đơn vị' })).toBeTruthy();
  expect(first.getByRole('rowheader', { name: 'Tăng ròng dư nợ' })).toBeTruthy();
  expect(first.getAllByRole('cell', { name: 'Triệu đồng' })).toHaveLength(5);
  expect(first.getByRole('cell', { name: 'Khách hàng' })).toBeTruthy();
  expect(first.getByRole('cell', { name: 'Thẻ' })).toBeTruthy();
  expect(first.getByText('0')).toBeTruthy();
  expect(first.getByText('Chưa đủ dữ liệu')).toBeTruthy();
  expect(within(cards[1]).getByText('Chưa có cấp bậc')).toBeTruthy();
  const table = await screen.findByRole('table', { name: 'Tổng KPI phòng' });
  expect(within(table).getByText('60%')).toBeTruthy();
  expect(within(table).getByText('400.000.000')).toBeTruthy();
});

it('đổi kỳ qua mốc chuyển chức danh và quay lại kỳ cũ', () => {
  const members: TeamMember[] = ['b', 'e'].map(UserId => ({
    UserId, FullName: UserId, MembershipId: UserId, TeamId: 't1', TeamRole: 'member', EffectiveFrom: '2026-01-01', EffectiveTo: null,
  }));
  const view = (month: string) => <KpiMembersProvider members={members} month={month}>
    <MemberTargetsPanel observations={[]} targets={{
      periods: [{ Id: 'one', TeamId: 't1', Month: month, Status: 'open' }], periodId: 'one',
      definitions: [], teamTargets: [], memberTargets: [],
    }} />
  </KpiMembersProvider>;
  const { rerender } = render(view('2026-12-01'));
  expect(screen.getAllByRole('article')).toHaveLength(2);
  rerender(view('2027-01-01'));
  expect(screen.queryByRole('article', { name: 'b' })).toBeNull();
  expect(screen.getByRole('article', { name: 'e' })).toBeTruthy();
  rerender(view('2026-12-01'));
  expect(screen.getByRole('article', { name: 'b' })).toBeTruthy();
});
