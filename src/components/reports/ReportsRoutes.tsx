import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import type { ReportPage } from '../../lib/reportPages';
import { ROUTE_OF } from '../../lib/routes';
import { LoadingState } from '../ui/FeedbackStates';

const Department = lazy(() => import('../views/DepartmentDashboardView').then(m => ({ default: m.DepartmentDashboardView })));
const Team = lazy(() => import('../views/TeamKpiView').then(m => ({ default: m.TeamKpiView })));
const Center = lazy(() => import('../views/ReportCenterView').then(m => ({ default: m.ReportCenterView })));
const Chat = lazy(() => import('./ReportChat').then(m => ({ default: m.ReportChat })));
const Rbo = lazy(() => import('../team/RboKpiReferenceTable').then(m => ({ default: m.RboKpiReferenceTable })));
const Kpi = lazy(() => import('../views/AdminKpiDataView').then(m => ({ default: m.AdminKpiDataView })));
const Staff = lazy(() => import('../views/AdminLoanOfficersView').then(m => ({ default: m.AdminLoanOfficersView })));
const Settings = lazy(() => import('../views/SettingsView').then(m => ({ default: m.SettingsView })));

const screens = {
  department: <Department />,
  team: <Team />,
  center: <Center sidebar />,
  kpi: <Kpi reports />,
  rbo: <Rbo />,
  chat: <Chat />,
  business: <Staff key="business" group="business" />,
  transactions: <Staff key="transactions" group="transactions" />,
};

function LoanSchedule() {
  const { pathname } = useLocation();
  const href = 'https://crm.felixhome.tech' + pathname;
  useEffect(() => { window.location.replace(href); }, [href]);
  return <a href={href}>Mở lịch trả nợ trong CRM</a>;
}

export function ReportsRoutes({ pages }: { pages: ReportPage[] }) {
  return (
    <Suspense fallback={<LoadingState />}>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        {pages.map(page => (
          <Route key={page.id} path={page.path} element={
            <div className={page.path.startsWith('/admin/') ? 'admin-workspace p-4 sm:p-5' : 'workspace-continuous'}>
              {screens[page.id]}
            </div>
          } />
        ))}
        <Route path={ROUTE_OF.settings} element={<div className="p-4"><Settings /></div>} />
        <Route path="/customers/:customerId/loans/:kunnId/schedule" element={<LoanSchedule />} />
        <Route path="*" element={<p role="alert" className="p-5">Không tìm thấy trang này.</p>} />
      </Routes>
    </Suspense>
  );
}
