import { Calculator } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { KpiCampaignPanel } from '../kpiCampaign/KpiCampaignPanel';
import { KpiForecastPanel } from '../kpiForecast/KpiForecastPanel';
import { WorkspacePageHeader } from '../ui/WorkspacePageHeader';
import { WorkspaceTabs, type WorkspaceTab } from '../ui/WorkspaceTabs';

type KpiForecastTab = 'rbo' | 'dot';

const TABS: WorkspaceTab<KpiForecastTab>[] = [
  { id: 'rbo', label: 'Dự báo KPI RBO, CSO' },
  { id: 'dot', label: 'KPI theo đợt' },
];

/** Tab đang mở nằm trên URL (`?tab=dot`) để đường dẫn cũ /kpi-dot mở thẳng tab đợt. Hai tab đều giữ trên trang nên số đã nhập không mất khi chuyển tab. */
export function KpiForecastView() {
  const [params, setParams] = useSearchParams();
  const tab: KpiForecastTab = params.get('tab') === 'dot' ? 'dot' : 'rbo';
  const select = (next: KpiForecastTab) => setParams(next === 'rbo' ? {} : { tab: next }, { replace: true });
  return (
    <div data-workspace-page className="min-w-0 bg-panel font-app pb-8">
      <WorkspacePageHeader title="Dự báo KPI" icon={Calculator} />
      <WorkspaceTabs tabs={TABS} active={tab} onSelect={select} label="Loại dự báo KPI" idPrefix="kpi" />
      {TABS.map(item => (
        <div key={item.id} role="tabpanel" id={`kpi-panel-${item.id}`} aria-labelledby={`kpi-tab-${item.id}`} hidden={tab !== item.id}>
          {item.id === 'rbo' ? <KpiForecastPanel /> : <KpiCampaignPanel />}
        </div>
      ))}
    </div>
  );
}
