import { useLocation, useSearchParams } from 'react-router';
import { reportIcons } from './reportIcons';
import { BarChart3 } from 'lucide-react';
import { reportTabs, selectedReport } from '../../lib/reportTabs';
import { reportCenterTabPath } from '../../lib/routes';

import { ReportMenu, type MenuControl } from './ReportMenu';

const items = reportTabs.map(tab => ({ ...tab, icon: reportIcons[tab.id], path: reportCenterTabPath(tab.id) }));

export function ReportCenterMenu({ onSelect, ...control }: MenuControl & { onSelect?: () => void }) {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const current = pathname.toLowerCase().replace(/\/+$/, '') === '/hub/reports' ? selectedReport(params.get('tab')) : null;
  return <ReportMenu {...control} title="Trung tâm báo cáo" menuId="reports-menu" icon={BarChart3}
    items={items} current={current} onSelect={onSelect} />;
}
