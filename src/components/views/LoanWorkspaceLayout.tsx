import { Outlet, useLocation, useNavigate } from 'react-router';
import { useLang } from '../../context/LanguageContext';
import { useModules } from '../../context/ModulesContext';
import { useCustomerNavigate, useSelectedCustomerId } from '../../hooks/useSelectedCustomerId';
import { loanSchedulePath, parseCustomerPath, screenPathFor } from '../../lib/customerRoutes';
import { canOpenPath, featureIdOfPath } from '../../lib/modules';
import { WorkspaceTabs } from '../ui/WorkspaceTabs';
import { LoanWorkspaceCustomerPicker } from '../portfolio/LoanWorkspaceCustomerPicker';
import { CustomerContextBar } from '../CustomerContextBar';
import { useCustomerProductDirectory } from '../../hooks/useCustomerProductDirectory';

const ID = 'loan-workspace';

export function LoanWorkspaceLayout() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const customerId = useSelectedCustomerId();
  const selectCustomer = useCustomerNavigate();
  const borrowers = useCustomerProductDirectory('loan');
  const { t } = useLang();
  const { allowed, disabledFeatures } = useModules();
  const screen = featureIdOfPath(pathname);
  const scheduleOpen = screen === 'loans'
    && (parseCustomerPath(pathname)?.kunnId != null || new URLSearchParams(search).get('tab') === 'schedule');
  const active = screen === 'credit-contracts' ? 'credit-contracts' : scheduleOpen ? 'schedule' : 'loans';
  const tabs = [
    { id: 'credit-contracts', label: t('nav.creditContracts') },
    { id: 'loans', label: t('nav.loans') },
    { id: 'schedule', label: 'Lịch trả nợ KUNN' },
  ] as const;
  const pathFor = (id: typeof active) => id === 'schedule' ? loanSchedulePath(customerId) : screenPathFor(id, customerId);
  const visibleTabs = tabs.filter(tab => canOpenPath(allowed, screenPathFor(tab.id === 'schedule' ? 'loans' : tab.id, customerId), disabledFeatures));
  const onSelectCustomer = (id: number | null) => {
    if (id === customerId) return;
    if (active === 'schedule') navigate(loanSchedulePath(id));
    else selectCustomer(id);
  };

  const outlet = <Outlet context={{ borrowers }} />;

  return (
    <div className="min-w-0">
      <CustomerContextBar picker={<LoanWorkspaceCustomerPicker key={`${active}-${customerId}`} borrowers={borrowers} customerId={customerId}
        onSelectCustomer={onSelectCustomer} />} />
      {visibleTabs.length < 2 ? outlet : <>
        <WorkspaceTabs tabs={visibleTabs} active={active} label={t('nav.loans')} idPrefix={ID}
          onSelect={id => { if (id !== active) navigate(pathFor(id)); }} />
        {visibleTabs.map(({ id }) => (
          <div key={id} role="tabpanel" id={`${ID}-panel-${id}`} aria-labelledby={`${ID}-tab-${id}`} hidden={active !== id}>
            {active === id && outlet}
          </div>
        ))}
      </>}
    </div>
  );
}
