import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useModules } from '../context/ModulesContext';
import { applicationPages, type AppId, type PageId } from '../lib/applications';
import { ROUTE_OF } from '../lib/routes';

export function useApplicationTabs(app: AppId) {
  const { allowed, disabledFeatures } = useModules();
  const pages = applicationPages(app, allowed, disabledFeatures);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const settings = pathname === ROUTE_OF.settings;
  const active = pathname === '/' ? pages[0]?.id : pages.find(page => '/' + page.id === pathname)?.id;
  const [lastPage, setLastPage] = useState('/');
  const [visited, setVisited] = useState<PageId[]>([]);
  useEffect(() => {
    if (active) {
      setLastPage(pathname);
      setVisited(ids => ids.includes(active) ? ids : [...ids, active]);
    }
  }, [active, pathname]);
  return {
    pages, active, settings,
    opened: pages.filter(page => page.id === active || visited.includes(page.id)),
    select: (id: PageId) => navigate('/' + id),
    goHome: () => navigate(lastPage, { replace: true }),
  };
}
