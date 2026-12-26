import type { TeamMember } from '../types/team';
import type { AdminUser } from './userAdmin';
import type { LoanOfficer } from './disbursementReport/officers';
import { staffGrade } from './staffDirectory';
import { RBO_KPI_RANKS, RBO_KPI_REFERENCE } from './rboKpiReference';

export function memberTargets(
  members: readonly Pick<TeamMember, 'UserId' | 'FullName'>[],
  accounts: readonly Pick<AdminUser, 'id' | 'role' | 'rboLevel'>[],
  officers: readonly LoanOfficer[],
) {
  const byId = new Map(accounts.map(account => [account.id, account]));
  const linked = new Map(officers.map(officer => [officer.userId, officer]));
  return members.flatMap(({ UserId, FullName }) => {
    const { role, level } = staffGrade(linked.get(UserId) ?? {}, byId.get(UserId));
    if (role !== 'RBO') return [];
    const column = level === null ? -1 : level - 1;
    const rank = RBO_KPI_RANKS[column] ?? null;
    const metrics = rank ? RBO_KPI_REFERENCE.map(({ id, label, unit, targets }) => ({
      id, label, unit, value: targets[column],
    })) : [];
    return [{ userId: UserId, name: FullName, role, rank, metrics }];
  });
}

export type MemberTarget = ReturnType<typeof memberTargets>[number];
