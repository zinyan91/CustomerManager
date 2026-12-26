import { createContext, useContext } from 'react';
import type { MemberTarget } from '../lib/memberTargets';

type Directory = { rows: MemberTarget[]; loading: boolean; error: string | null; reload: () => void };

export const KpiMembersContext = createContext<Directory | null>(null);

export function useKpiMembers() {
  return useContext(KpiMembersContext);
}
