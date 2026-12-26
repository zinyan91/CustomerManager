import type { KpiObservationInput } from '../types/kpi';
import type { TeamMember } from '../types/team';
import { KPI_FORECAST_REGIONS } from '../types/kpiForecast';
import { KPI_CAMPAIGNS } from './kpiCampaigns';

export const forecastColumns = {
  month: 'Kỳ (YYYY-MM)', rank: 'Cấp RBO (RBO1–RBO6)', region: 'Khu vực (Khu vực 5)',
  tenure: 'Thâm niên (tháng)', netDeposit: 'Tăng ròng huy động CKH bình quân RBO (VND)',
  netCasa: 'Tăng ròng CASA bình quân (VND)', customers: 'Khách hàng active',
  cards: 'Thẻ tín dụng active', managedDeposit: 'Quy mô huy động CKH chăm sóc (VND)',
  rating: 'Xếp loại PFC theo đợt',
} as const;

export type ForecastSupplement = Partial<Record<keyof typeof forecastColumns, string | number>>;
export const forecastKeys = Object.keys(forecastColumns) as (keyof typeof forecastColumns)[];

const legacyRankColumn = 'Cấp (RBO1–RBO6, PFC1–PFC3)';

export function forecastTemplate(members: TeamMember[], rboIds: Set<string>, previous: KpiObservationInput[], month: string) {
  const saved = new Map(previous.filter(row => row.MetricCode === 'service_fees' && row.Forecast)
    .map(row => [row.UserId, row.Forecast!]));
  const keys = forecastKeys.filter(key => !['managedDeposit', 'rating'].includes(key)
    || previous.some(row => row.Forecast?.[key] != null));
  const legacy = previous.some(row => String(row.Forecast?.rank).startsWith('PFC'));
  const header = (key: keyof ForecastSupplement) => key === 'rank' && legacy ? legacyRankColumn : forecastColumns[key];
  const rows = members.filter(member => rboIds.has(member.UserId) || saved.has(member.UserId)).map(({ UserId, FullName }) => {
    const data = saved.get(UserId);
    return { UserId, FullName, ...Object.fromEntries(keys.map(key => [
      header(key), data?.[key] ?? (key === 'month' ? month.slice(0, 7) : null),
    ])) };
  });
  return { rows, headers: ['UserId', 'FullName', ...keys.map(header)] };
}

export function parseSupplement(record: Record<string, unknown>) {
  const result: ForecastSupplement = {};
  for (const key of forecastKeys) {
    const value = record[forecastColumns[key]] ?? (key === 'rank' ? record[legacyRankColumn] : undefined);
    if (value == null || value === '') continue;
    if (key === 'region' || key === 'rank' || key === 'rating' || key === 'month') {
      const text = String(value).trim();
      if ((key === 'region' && !KPI_FORECAST_REGIONS.some(item => item === text))
        || (key === 'rank' && !/^(RBO[1-6]|PFC[1-3])$/.test(text))
        || (key === 'month' && !/^\d{4}-(0[1-9]|1[0-2])$/.test(text))
        || (key === 'rating' && !KPI_CAMPAIGNS.some(c => c.ratings.some(r => r.label === text)))) {
        throw new Error(`${forecastColumns[key]} không hợp lệ.`);
      }
      result[key] = text;
    } else {
      if (typeof value !== 'number' || !Number.isSafeInteger(value)
        || (value < 0 && key !== 'netDeposit' && key !== 'netCasa')) {
        throw new Error(`${forecastColumns[key]} không hợp lệ.`);
      }
      result[key] = value;
    }
  }
  return result;
}

export function joinForecastSheet(rows: Record<string, unknown>[], extra: Record<string, unknown>[]) {
  const fees = new Map(rows.filter(row => row.MetricCode === 'service_fees').map(row => [String(row.UserId).trim(), row]));
  const seen = new Set<string>();
  for (const record of extra) {
    const id = String(record.UserId ?? '').trim();
    const data = parseSupplement(record);
    if (!forecastKeys.some(key => key !== 'month' && data[key] != null)) continue;
    const row = fees.get(id);
    if (!row || seen.has(id)) throw new Error(`Dự báo KPI: trùng tài khoản hoặc thiếu dòng phí của ${id}.`);
    seen.add(id);
    row.Forecast = data;
  }
  return rows;
}
