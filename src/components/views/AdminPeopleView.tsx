import { useSearchParams } from 'react-router';
import { WorkspaceTabs } from '../ui/WorkspaceTabs';
import { AdminLoanOfficersView } from './AdminLoanOfficersView';
import { UserManagementView } from './UserManagementView';

const TABS = [
  { id: 'accounts', label: 'Người dùng' },
  { id: 'officers', label: 'Nhân viên kinh doanh' },
  { id: 'transactions', label: 'Bộ phận giao dịch' },
] as const;

export function AdminPeopleView() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab');
  const active = tab === 'officers' || tab === 'transactions' ? tab : 'accounts';

  return (
    <div className="min-w-0 space-y-4">
      <WorkspaceTabs tabs={TABS} active={active} label="Quản lý nhân sự" idPrefix="admin-people"
        onSelect={id => setParams(id === 'accounts' ? {} : { tab: id }, { replace: true })} />
      {TABS.map(({ id }) => (
        <div key={id} role="tabpanel" id={`admin-people-panel-${id}`} aria-labelledby={`admin-people-tab-${id}`} hidden={active !== id}>
          {active === id && (id === 'accounts' ? <UserManagementView />
            : <AdminLoanOfficersView group={id === 'transactions' ? 'transactions' : 'business'} />)}
        </div>
      ))}
    </div>
  );
}
