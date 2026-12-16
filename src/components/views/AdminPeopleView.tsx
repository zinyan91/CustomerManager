import { useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { UserManagementView } from './UserManagementView';

export function AdminPeopleView() {
  const [params] = useSearchParams();
  const tab = params.get('tab');
  const group = tab === 'officers' ? 'business' : tab === 'transactions' ? 'transactions' : null;
  const href = group && 'https://reports.felixhome.tech/admin/' + group;
  useEffect(() => { if (href) window.location.replace(href); }, [href]);
  return href ? <a href={href}>Mở Nhân sự</a> : <UserManagementView />;
}
