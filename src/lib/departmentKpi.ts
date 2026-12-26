import type { KpiDefinition } from '../types/kpi';
import type { KpiDashboardSource } from '../types/kpiDashboard';
import { kpiCompletion, kpiSeries, kpiUsersAt, latestKpiBatches } from './kpiReport';

export type TeamMonth = Pick<KpiDashboardSource, 'periods' | 'batches' | 'observations' | 'memberships' | 'teamTargets'> & { teamId: string };

function prepare(source: TeamMonth, month: string) {
  const periods = source.periods.filter(p => p.TeamId === source.teamId && p.Month.slice(0, 7) === month);
  const period = periods.length === 1 ? periods[0] : null;
  const batch = latestKpiBatches(source.batches).find(b => b.PeriodId === period?.Id);
  const users = batch ? kpiUsersAt(source.memberships, batch.DataAsOf) : [];
  const rows = source.observations.filter(row => row.BatchId === batch?.Id);
  return { source, period, batch, users, rows };
}

function scopeError(teams: ReturnType<typeof prepare>[], month: string) {
  if (!teams.length || teams.some(t => !t.period)) return 'Thiếu kỳ của team';
  if (teams.some(t => !t.batch || t.batch.DataAsOf.slice(0, 7) !== month)) return 'Thiếu số tháng';
  if (new Set(teams.map(t => t.batch?.DataAsOf)).size !== 1) return 'Khác mốc dữ liệu';
  if (teams.some(t => !t.users.length || t.rows.some(row => !t.users.includes(row.UserId)))) return 'Chưa đủ dữ liệu thành viên';
  const users = teams.flatMap(t => t.users);
  if (new Set(users).size !== users.length) return 'Trùng thành viên';
  return null;
}

function ruleError({ Code, Name, Unit, Aggregation }: KpiDefinition) {
  if (/bình quân|lũy kế|luỹ kế|trung bình|tỷ lệ|tỉ lệ|%/i.test(Name)) return 'Chưa có quy tắc tổng hợp';
  if (['new_customers', 'credit_cards'].includes(Code)) {
    return Unit === 'count' && Aggregation === 'flow' ? null : 'Sai đơn vị hoặc kỳ';
  }
  if (!['net_loan', 'net_term_deposit', 'net_casa', 'service_fees', 'loan_balance'].includes(Code)) return 'Chưa có quy tắc tổng hợp';
  return Unit === 'VND' && Aggregation === (Code === 'loan_balance' ? 'stock' : 'flow') ? null : 'Sai đơn vị hoặc kỳ';
}

export function departmentKpi(sources: TeamMonth[], definitions: KpiDefinition[], month: string) {
  const teams = sources.map(source => prepare(source, month));
  const issue = scopeError(teams, month);
  return definitions.map(definition => {
    const code = definition.Code;
    const missing = (reason: string) => ({ definition, target: null, actual: null, completion: null, reason });
    const error = issue || ruleError(definition);
    if (error) return missing(error);
    let plan = 0;
    let total = 0;
    let positiveCounts = 0;
    let hasPlan = true;
    for (const { source, period, users, rows } of teams) {
      const targets = source.teamTargets.filter(t => t.PeriodId === period?.Id && t.MetricCode === code);
      if (targets.length !== 1 || !Number.isFinite(targets[0].Amount)) hasPlan = false;
      else plan += targets[0].Amount;
      const entries = rows.filter(row => row.MetricCode === code);
      if (entries.length !== users.length || new Set(entries.map(r => r.UserId)).size !== entries.length
        || entries.some(r => !Number.isFinite(r.Amount))) return missing('Thiếu hoặc trùng số thực hiện');
      if (definition.Unit === 'count') {
        positiveCounts += entries.filter(r => r.Amount > 0).length;
        if (positiveCounts > 1) return missing(code === 'credit_cards' ? 'Thiếu mã thẻ để loại trùng' : 'Thiếu mã khách hàng để loại trùng');
      }
      const point = kpiSeries(source.periods, source.batches, source.observations, source.memberships,
        month, code, definition.Aggregation, null).at(-1);
      if (point?.actual == null) return missing('Thiếu số thực hiện');
      total += point.actual;
    }
    const target = hasPlan ? Math.round(plan * 100) / 100 : null;
    const actual = Math.round(total * 100) / 100;
    return { definition, target, actual, completion: kpiCompletion(actual, target),
      reason: target === null ? 'Thiếu kế hoạch' : target <= 0 ? 'Kế hoạch không dương' : null };
  });
}
