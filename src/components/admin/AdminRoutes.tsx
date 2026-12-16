import { lazy } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router';

const AdminLayout = lazy(() => import('./AdminLayout').then(m => ({ default: m.AdminLayout })));
const AdminOverviewView = lazy(() => import('../views/AdminOverviewView').then(m => ({ default: m.AdminOverviewView })));
const CustomerTransferView = lazy(() => import('../views/CustomerTransferView').then(m => ({ default: m.CustomerTransferView })));
const StorageConfigView = lazy(() => import('../views/StorageConfigView').then(m => ({ default: m.StorageConfigView })));
const AiConfigView = lazy(() => import('../views/AiConfigView').then(m => ({ default: m.AiConfigView })));
const UserModulesView = lazy(() => import('../views/UserModulesView').then(m => ({ default: m.UserModulesView })));
const AdminPeopleView = lazy(() => import('../views/AdminPeopleView').then(m => ({ default: m.AdminPeopleView })));
const AdminTeamsView = lazy(() => import('../views/AdminTeamsView').then(m => ({ default: m.AdminTeamsView })));

function LegacyUserModulesRoute() {
  const { userId } = useParams();
  const { search, hash } = useLocation();
  const params = new URLSearchParams(search);
  if (userId) params.set('userId', userId);
  return <Navigate to={{ pathname: '/admin/modules', search: params.toString(), hash }} replace />;
}

export function AdminRoutes() {
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route index element={<AdminOverviewView />} />
        <Route path="users" element={<AdminPeopleView />} />
        <Route path="teams" element={<AdminTeamsView />} />
        <Route path="modules" element={<UserModulesView />} />
        <Route path="users/:userId" element={<LegacyUserModulesRoute />} />
        <Route path="transfer" element={<CustomerTransferView />} />
        <Route path="storage" element={<StorageConfigView />} />
        <Route path="ai" element={<AiConfigView />} />
        <Route path="*" element={<p role="alert">Không tìm thấy trang này.</p>} />
      </Route>
    </Routes>
  );
}
