import { ADMIN_NAV } from './adminNav';
import type { ReportPage } from './reportPages';
import { reportTabs } from './reportTabs';
import { reportCenterTabPath } from './routes';
import { foldSearch } from './textFold';

export function searchReportPages(pages: ReportPage[], query: string) {
  const words = foldSearch(query).split(' ');
  return pages.flatMap<{ path: string; label: string }>(page => {
    if (page.id === 'center') return reportTabs.map(tab => ({ label: tab.label, path: reportCenterTabPath(tab.id) }));
    if (page.id === 'admin') return [...ADMIN_NAV];
    return [page];
  }).filter(item => words.every(word => foldSearch(item.label).includes(word)));
}
