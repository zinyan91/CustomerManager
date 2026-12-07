import { useSearchParams } from 'react-router';
import { WorkspaceTabs } from '../ui/WorkspaceTabs';
import { AdminLoanOfficersView } from './AdminLoanOfficersView';
import { UserManagementView } from './UserManagementView';

const TABS = [
  { id: 'accounts', label: 'Người dùng' },
  { id: 'officers', label: 'Cán bộ quản lý' },
] as const;

export function AdminPeopleView() {
  const [params, setParams] = useSearchParams();
  const active = params.get('tab') === 'officers' ? 'officers' : 'accounts';

  return (
    <div className="min-w-0 space-y-4">
      <WorkspaceTabs tabs={TABS} active={active} label="Người dùng và cán bộ quản lý" idPrefix="admin-people"
        onSelect={id => setParams(id === 'officers' ? { tab: id } : {}, { replace: true })} />
      {TABS.map(({ id }) => (
        <div key={id} role="tabpanel" id={`admin-people-panel-${id}`} aria-labelledby={`admin-people-tab-${id}`} hidden={active !== id}>
          {active === id && (id === 'officers' ? <AdminLoanOfficersView /> : <UserManagementView />)}
        </div>
      ))}
    </div>
  );
}
