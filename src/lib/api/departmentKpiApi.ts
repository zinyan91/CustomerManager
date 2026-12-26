import type { Team } from '../../types/team';
import type { TeamMonth } from '../departmentKpi';
import { latestKpiBatches } from '../kpiReport';
import { fetchKpiPeriods, fetchKpiTargets } from './kpiTargetsApi';
import { fetchKpiBatches, fetchKpiMembershipHistory, fetchKpiObservations } from './kpiObservationApi';

export async function fetchDepartmentMonth(teams: Team[], month: string, current: TeamMonth) {
  const start = Date.parse(`${month}-01T00:00:00+07:00`);
  const end = Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 1) - 7 * 3600000;
  const sources: TeamMonth[] = [];
  for (const team of teams) {
    if (team.Id === current.teamId) {
      sources.push(current);
      continue;
    }
    const [periods, memberships] = await Promise.all([fetchKpiPeriods(team.Id), fetchKpiMembershipHistory(team.Id)]);
    const period = periods.find(item => item.Month.slice(0, 7) === month);
    if (!period) {
      const hasMembers = memberships.some(item => Date.parse(item.EffectiveFrom) < end
        && (!item.EffectiveTo || Date.parse(item.EffectiveTo) > start));
      if (hasMembers || (team.IsActive && Date.parse(team.CreatedAt) < end)) {
        sources.push({ teamId: team.Id, periods: [], memberships, batches: [], observations: [], teamTargets: [] });
      }
      continue;
    }
    const [allBatches, targets] = await Promise.all([fetchKpiBatches([period.Id]), fetchKpiTargets(period.Id)]);
    const batches = latestKpiBatches(allBatches);
    const observations = await fetchKpiObservations(batches.map(batch => batch.Id));
    sources.push({ teamId: team.Id, periods: [period], memberships, batches, observations, teamTargets: targets.teamTargets });
  }
  return sources;
}
