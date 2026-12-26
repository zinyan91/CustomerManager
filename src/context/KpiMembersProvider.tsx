import type { ReactNode } from 'react';
import { useStaffAccounts } from '../hooks/useStaffAccounts';
import { useLoanOfficerAdmin } from '../hooks/useLoanOfficerAdmin';
import { memberTargets } from '../lib/memberTargets';
import type { TeamMember } from '../types/team';
import { KpiMembersContext } from './KpiMembersContext';

export function KpiMembersProvider({ members, month, children }: { members: TeamMember[]; month?: string; children: ReactNode }) {
  const accounts = useStaffAccounts(true);
  const staff = useLoanOfficerAdmin();
  const value = {
    rows: memberTargets(members, accounts.users, staff.officers, month),
    loading: staff.loading || accounts.loading,
    error: staff.error || accounts.error,
    reload: staff.error ? staff.reload : accounts.reload,
  };
  return <KpiMembersContext.Provider value={value}>{children}</KpiMembersContext.Provider>;
}
