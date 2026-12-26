import { describe, expect, it } from 'vitest';
import { KPI_CAMPAIGN_3175 } from '../kpiCampaigns';
import { calculateKpiForecast, createKpiForecastInputs } from '../kpiForecast';
import { RBO_KPI_RANKS, RBO_KPI_REFERENCE } from '../rboKpiReference';

const METRIC_IDS = [
  'netLoan',
  'netDeposit',
  'netCasa',
  'managedLoan',
  'fees',
  'activeCustomers',
  'cards',
] as const;

describe('RBO_KPI_REFERENCE', () => {
  it('khớp toàn bộ chỉ tiêu RBO1–RBO6 với kpiForecast (QĐ 1799) và kpiCampaigns (3175), bao gồm RBO5 = 34 KH active', () => {
    expect(RBO_KPI_REFERENCE).toHaveLength(METRIC_IDS.length);

    RBO_KPI_RANKS.forEach((rank, rankIndex) => {
      const inputs = createKpiForecastInputs();
      inputs.rank = rank;
      inputs.tenureMonths = 24;
      const forecast = calculateKpiForecast(inputs);
      const campaignTargets = KPI_CAMPAIGN_3175.policy[rank]!.targets;

      METRIC_IDS.forEach((metricId, metricIndex) => {
        const refValue = RBO_KPI_REFERENCE[metricIndex].targets[rankIndex];
        const forecastPlan = forecast.rows.find(row => row.id === metricId)?.plan;
        expect(refValue, `${rank}.${metricId} vs kpiForecast`).toBe(forecastPlan);
        expect(refValue, `${rank}.${metricId} vs KPI_CAMPAIGN_3175`).toBe(campaignTargets[metricId]);
      });
    });

    const activeRow = RBO_KPI_REFERENCE.find(row => row.label === 'Số lượng khách hàng active');
    expect(activeRow?.targets[4]).toBe(34);
  });
});
