import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import { useOptionalModules } from '../../context/ModulesContext';
import { canOpenPath } from '../../lib/modules';
import type { ReportPage } from '../../lib/reportPages';
import { ROUTE_OF } from '../../lib/routes';
import { LoadingState } from '../ui/FeedbackStates';

const Department = lazy(() => import('../views/DepartmentDashboardView').then(m => ({ default: m.DepartmentDashboardView })));
const Team = lazy(() => import('../views/TeamKpiView').then(m => ({ default: m.TeamKpiView })));
const Progress = lazy(() => import('../views/LoanProgressView').then(m => ({ default: m.LoanProgressView })));
const Center = lazy(() => import('../views/ReportCenterView').then(m => ({ default: m.ReportCenterView })));
const Chat = lazy(() => import('./ReportChat').then(m => ({ default: m.ReportChat })));
const Rbo = lazy(() => import('../team/RboKpiReferenceTable').then(m => ({ default: m.RboKpiReferenceTable })));
const Kpi = lazy(() => import('../views/AdminKpiDataView').then(m => ({ default: m.AdminKpiDataView })));
const Staff = lazy(() => import('../views/AdminLoanOfficersView').then(m => ({ default: m.AdminLoanOfficersView })));
const Admin = lazy(() => import('../admin/AdminRoutes').then(m => ({ default: m.AdminRoutes })));
const Settings = lazy(() => import('../views/SettingsView').then(m => ({ default: m.SettingsView })));

const Studio = lazy(() => import('./ReportsAiStudio').then(m => ({ default: m.ReportsAiStudio })));

const screens = {
  studio: <Studio />,
  department: <Department />,
  team: <Team />,
  progress: <Progress />,
  center: <Center sidebar />,
  kpi: <Kpi reports />,
  rbo: <Rbo />,
  chat: <Chat />,
  admin: <Admin />,
  business: <Staff key="business" group="business" />,
  transactions: <Staff key="transactions" group="transactions" />,
};

function LoanSchedule() {
  const { pathname, search, hash } = useLocation();
  const href = 'https://crm.felixhome.tech' + pathname + search + hash;
  useEffect(() => { window.location.replace(href); }, [href]);
  return <a href={href}>Mở lịch trả nợ trong CRM</a>;
}

export function ReportsRoutes({ pages }: { pages: ReportPage[] }) {
  const modules = useOptionalModules();
  const visiblePages = modules
    ? pages.filter(page => canOpenPath(modules.allowed, page.path, modules.disabledFeatures))
    : pages;
  const landing = visiblePages[0]?.path ?? ROUTE_OF.settings;
  const canOpenSchedule = !modules || canOpenPath(modules.allowed, '/customers/0/loans/0/schedule', modules.disabledFeatures);
  return (
    <Suspense fallback={<LoadingState />}>
      <Routes>
        <Route path="/" element={<Navigate to={landing} replace />} />
        {visiblePages.map(page => (
          <Route key={page.id} path={page.id === 'admin' ? '/admin/*' : page.path} element={
            <div className={page.id === 'admin' ? '' : page.path.startsWith('/admin/') ? 'admin-workspace p-4 sm:p-5' : 'workspace-continuous'}>
              {screens[page.id]}
            </div>
          } />
        ))}
        <Route path={ROUTE_OF.settings} element={<div className="p-4"><Settings /></div>} />
        {canOpenSchedule && <Route path="/customers/:customerId/loans/:kunnId/schedule" element={<LoanSchedule />} />}
        <Route path="*" element={<p role="alert" className="p-5">Không tìm thấy trang này.</p>} />
      </Routes>
    </Suspense>
  );
}
