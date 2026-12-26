import type { KpiObservation, KpiTargetsData } from '../types/kpi';
import { KPI_FEE_FIELDS } from '../types/kpi';
import { KPI_FORECAST_REGIONS, type KpiForecastInputs } from '../types/kpiForecast';
import { calculateKpiForecast, RANK_POLICY } from './kpiForecast';
import type { MemberTarget } from './memberTargets';

const million = 1_000_000;
const integer = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value);
const count = (value: unknown): value is number => integer(value) && value >= 0;

function memberSource(member: MemberTarget, targets: KpiTargetsData, rows: KpiObservation[]) {
  const { rank, userId } = member;
  const period = targets.periods.find(item => item.Id === targets.periodId);
  if (!period || !rank) return null;
  function observation(code: string, aggregation: 'flow' | 'stock') {
    const definition = targets.definitions.find(item => item.Code === code);
    const found = rows.filter(row => row.UserId === userId && row.MetricCode === code);
    if (definition?.Unit !== 'VND' || definition.Aggregation !== aggregation || found.length !== 1
      || !Number.isFinite(found[0].Amount)) return null;
    return found[0];
  }
  const fee = observation('service_fees', 'flow');
  const loan = observation('net_loan', 'flow');
  const balance = observation('loan_balance', 'stock');
  const forecast = fee?.Forecast;
  const data = forecast?.month === period.Month.slice(0, 7) && forecast.rank === rank ? forecast : null;
  return { loan, balance, fee, data, period, netDeposit: data?.netDeposit };
}

export function memberActuals(member: MemberTarget, targets: KpiTargetsData, rows: KpiObservation[]) {
  const source = memberSource(member, targets, rows);
  const { loan, balance, fee, data, netDeposit } = source ?? {};
  return {
    netLoan: loan ? loan.Amount / million : null,
    managedLoan: balance && balance.Amount >= 0 ? balance.Amount / million : null,
    fees: fee ? fee.Amount / million : null,
    netDeposit: integer(netDeposit) ? netDeposit / million : null,
    netCasa: integer(data?.netCasa) ? data.netCasa / million : null,
    activeCustomers: count(data?.customers) ? data.customers : null,
    cards: count(data?.cards) ? data.cards : null,
  };
}

export function memberCompletion(member: MemberTarget, targets: KpiTargetsData, rows: KpiObservation[]) {
  const { rank, userId } = member;
  const source = memberSource(member, targets, rows);
  if (!rank || !source?.fee || !source.data) return null;
  const { loan, balance, fee, data, period, netDeposit } = source;
  const policy = RANK_POLICY[rank];
  if (!policy || member.metrics.some(metric => policy.targets[metric.id] !== metric.value)) return null;
  const region = KPI_FORECAST_REGIONS.find(item => item === data.region);
  if (!region || !count(data.tenure) || !count(data.cards) || !count(data.customers)
    || !integer(netDeposit) || !integer(data.netCasa)) return null;
  const parts = KPI_FEE_FIELDS.map(field => fee[field]);
  if (!parts.every((value): value is number => typeof value === 'number' && Number.isFinite(value))
    || parts.reduce((sum, value) => sum + Math.round(value * 100), 0) !== Math.round(fee.Amount * 100)) return null;
  const [beautifulNumber, nonLifeInsurance, lifeInsurance, cancelledInsurance, creditActivity, fx, counterAndDigital]
    = parts.map(value => value / million);
  if (!loan || !balance || balance.Amount < 0) return null;
  const inputs: KpiForecastInputs = {
    rank, region, tenureMonths: data.tenure,
    actuals: {
      netLoan: loan.Amount / million, managedLoan: balance.Amount / million,
      netDeposit: netDeposit / million, netCasa: data.netCasa / million,
      managedDeposit: 0,
      activeCustomers: data.customers, cards: data.cards,
    },
    fees: { beautifulNumber, nonLifeInsurance, lifeInsurance, cancelledInsurance, creditActivity, fx, counterAndDigital },
  };
  const result = calculateKpiForecast(inputs);
  if (result.planPoints <= 0 || result.rows.length !== member.metrics.length) return null;
  const comparable = { netLoan: 'net_loan', managedLoan: 'loan_balance', fees: 'service_fees' };
  for (const row of result.rows) {
    if (!member.metrics.some(metric => metric.id === row.id && metric.unit === row.unit)) return null;
    if (!(row.id in comparable)) continue;
    const code = comparable[row.id as keyof typeof comparable];
    const assigned = targets.memberTargets.find(item => item.PeriodId === period.Id && item.UserId === userId && item.MetricCode === code);
    if (assigned && Math.round(row.plan * million * 100) !== Math.round(assigned.Amount * 100)) return null;
  }
  return result;
}
