import { Outlet, useLocation, useNavigate } from 'react-router';
import { useLang } from '../../context/LanguageContext';
import { useModules } from '../../context/ModulesContext';
import { useSelectedCustomerId } from '../../hooks/useSelectedCustomerId';
import { screenPathFor } from '../../lib/customerRoutes';
import { canOpenPath, featureIdOfPath } from '../../lib/modules';
import { WorkspaceTabs } from '../ui/WorkspaceTabs';

const ID = 'loan-workspace';

export function LoanWorkspaceLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const customerId = useSelectedCustomerId();
  const { t } = useLang();
  const { allowed, disabledFeatures } = useModules();
  const active = featureIdOfPath(pathname) === 'credit-contracts' ? 'credit-contracts' : 'loans';
  const tabs = [
    { id: 'loans', label: t('nav.loans') },
    { id: 'credit-contracts', label: t('nav.creditContracts') },
  ] as const;
  const pathFor = (id: typeof active) => screenPathFor(id, customerId);
  const visibleTabs = tabs.filter(tab => canOpenPath(allowed, pathFor(tab.id), disabledFeatures));

  if (visibleTabs.length < 2) return <Outlet />;

  return (
    <div className="min-w-0 space-y-4">
      <WorkspaceTabs tabs={visibleTabs} active={active} label={t('nav.loans')} idPrefix={ID}
        onSelect={id => { if (id !== active) navigate(pathFor(id)); }} />
      {visibleTabs.map(({ id }) => (
        <div key={id} role="tabpanel" id={`${ID}-panel-${id}`} aria-labelledby={`${ID}-tab-${id}`} hidden={active !== id}>
          {active === id && <Outlet />}
        </div>
      ))}
    </div>
  );
}
