import { useEffect, useState } from 'react';
import type { Team } from '../types/team';
import type { KpiTargetsData } from '../types/kpi';
import { fetchDepartmentMonth } from '../lib/api/departmentKpiApi';
import { departmentKpi } from '../lib/departmentKpi';
import type { useKpiReport } from './useKpiReport';

export type CurrentReport = NonNullable<ReturnType<typeof useKpiReport>['data']>;

export function useDepartmentKpi(teams: Team[], targets: KpiTargetsData, report: CurrentReport) {
  const [state, setState] = useState<{ report: CurrentReport; rows?: ReturnType<typeof departmentKpi>; error?: string }>();
  useEffect(() => {
    let cancelled = false;
    const period = targets.periods.find(item => item.Id === targets.periodId);
    if (!period) return;
    const month = period.Month.slice(0, 7);
    void fetchDepartmentMonth(teams, month, { ...report, teamId: period.TeamId, periods: [period] })
      .then(sources => {
        if (!cancelled) setState({ report, rows: departmentKpi(sources, targets.definitions, month) });
      }).catch(reason => {
        if (!cancelled) setState({ report, error: reason instanceof Error ? reason.message : String(reason) });
      });
    return () => { cancelled = true; };
  }, [teams, targets, report]);
  return state?.report === report ? state : null;
}
