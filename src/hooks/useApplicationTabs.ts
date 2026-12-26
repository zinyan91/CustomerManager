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
  const normalizedPath = pathname.replace(/\/+$/, '') || '/';
  const settings = normalizedPath === ROUTE_OF.settings;
  const active = normalizedPath === '/' ? pages[0]?.id : pages.find(page => '/' + page.id === normalizedPath)?.id;
  const [lastPage, setLastPage] = useState('/');
  const [visited, setVisited] = useState<PageId[]>([]);
  useEffect(() => {
    if (active) {
      setLastPage(normalizedPath);
      setVisited(ids => ids.includes(active) ? ids : [...ids, active]);
    }
  }, [active, normalizedPath]);
  return {
    pages, active, settings,
    opened: pages.filter(page => page.id === active || visited.includes(page.id)),
    select: (id: PageId) => navigate('/' + id),
    goHome: () => navigate(lastPage, { replace: true }),
  };
}
