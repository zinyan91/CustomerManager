import { useKpiForecast } from '../../hooks/useKpiForecast';
import { KpiForecastBonus } from './KpiForecastBonus';
import { KpiForecastControls } from './KpiForecastControls';
import { KpiForecastSummary } from './KpiForecastSummary';
import { KpiForecastTable } from './KpiForecastTable';

/** Tab Dự báo KPI RBO, CSO: nhập số thực hiện dự kiến, xem điểm và thưởng. */
export function KpiForecastPanel() {
  const forecast = useKpiForecast();
  return (
    <div className="w-full space-y-4 pt-4 text-ink">
      <KpiForecastControls inputs={forecast.inputs} onRankChange={forecast.setRank}
        onRegionChange={forecast.setRegion} onTenureChange={forecast.setTenureMonths} />
      <KpiForecastSummary result={forecast.result} />
      <KpiForecastTable result={forecast.result} onActualChange={forecast.setActual} onFeeChange={forecast.setFee} />
      <KpiForecastBonus result={forecast.result} rank={forecast.inputs.rank} />
    </div>
  );
}
