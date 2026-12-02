import { useKpiCampaign } from '../../hooks/useKpiCampaign';
import { KpiCampaignControls } from './KpiCampaignControls';
import { KpiCampaignSummary } from './KpiCampaignSummary';
import { KpiCampaignTable } from './KpiCampaignTable';
import { KpiForecastBonus } from '../kpiForecast/KpiForecastBonus';

/** Tab KPI theo đợt: chọn đợt, nhập số thực hiện, xem điểm và thưởng. */
export function KpiCampaignPanel() {
  const kpi = useKpiCampaign();
  return (
    <div className="w-full space-y-4 pt-4 text-ink">
      {kpi.campaign && kpi.result
        ? <>
            <KpiCampaignControls campaigns={kpi.campaigns} campaign={kpi.campaign} inputs={kpi.inputs}
              onCampaignChange={kpi.setCampaignId} onRankChange={kpi.setRank} onRegionChange={kpi.setRegion}
              onTenureChange={kpi.setTenureMonths} onRatingChange={kpi.setRating} />
            <KpiCampaignSummary result={kpi.result} />
            <KpiCampaignTable result={kpi.result} onActualChange={kpi.setActual} onFeeChange={kpi.setFee} />
            <KpiForecastBonus result={kpi.result} rank={kpi.inputs.rank} />
          </>
        : <p className="px-3 text-sm text-ink-muted">Chưa có đợt KPI nào.</p>}
    </div>
  );
}
