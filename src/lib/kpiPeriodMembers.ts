import type { TeamMember } from '../types/team';

export function kpiPeriodMembers(
  history: Omit<TeamMember, 'FullName'>[],
  accounts: { id: string; fullName: string | null }[],
  month: string,
): TeamMember[] {
  const [year, number] = month.split('-').map(Number);
  const next = Date.UTC(year, number, 1) - 7 * 3600000;
  const names = new Map(accounts.map(account => [account.id, account.fullName]));
  return history.filter(row => Date.parse(row.EffectiveFrom) < next
    && (row.EffectiveTo === null || Date.parse(row.EffectiveTo) >= next))
    .map(row => ({ ...row, FullName: names.get(row.UserId) || 'Chưa có tên' }))
    .sort((a, b) => a.TeamRole.localeCompare(b.TeamRole) || a.FullName.localeCompare(b.FullName, 'vi'));
}
