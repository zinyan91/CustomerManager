import { useLocation, useSearchParams } from 'react-router';
import { BarChart3 } from 'lucide-react';
import { reportTabs, selectedReport } from '../../lib/reportTabs';
import { reportCenterTabPath } from '../../lib/routes';

import { ReportMenu } from './ReportMenu';

const items = reportTabs.map(tab => ({ ...tab, path: reportCenterTabPath(tab.id) }));

export function ReportCenterMenu({ onSelect }: { onSelect?: () => void }) {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const current = pathname.replace(/\/+$/, '') === '/hub/reports' ? selectedReport(params.get('tab')) : null;
  return <ReportMenu title="Trung tâm báo cáo" menuId="reports-menu" icon={BarChart3}
    items={items} current={current} onSelect={onSelect} />;
}
