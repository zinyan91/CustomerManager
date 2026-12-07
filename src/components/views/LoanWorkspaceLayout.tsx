import { Outlet, useLocation, useNavigate } from 'react-router';
import { useLang } from '../../context/LanguageContext';
import { useModules } from '../../context/ModulesContext';
import { useCustomerNavigate, useSelectedCustomerId } from '../../hooks/useSelectedCustomerId';
import { screenPathFor } from '../../lib/customerRoutes';
import { canOpenPath, featureIdOfPath } from '../../lib/modules';
import { WorkspaceTabs } from '../ui/WorkspaceTabs';
import { CustomerPicker } from '../ui/CustomerPicker';
import { CustomerContextBar } from '../CustomerContextBar';
import { useCustomerProductDirectory } from '../../hooks/useCustomerProductDirectory';

const ID = 'loan-workspace';

export function LoanWorkspaceLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const customerId = useSelectedCustomerId();
  const selectCustomer = useCustomerNavigate();
  const borrowers = useCustomerProductDirectory('loan');
  const { t } = useLang();
  const { allowed, disabledFeatures } = useModules();
  const active = featureIdOfPath(pathname) === 'credit-contracts' ? 'credit-contracts' : 'loans';
  const tabs = [
    { id: 'credit-contracts', label: t('nav.creditContracts') },
    { id: 'loans', label: t('nav.loans') },
  ] as const;
  const pathFor = (id: typeof active) => screenPathFor(id, customerId);
  const visibleTabs = tabs.filter(tab => canOpenPath(allowed, pathFor(tab.id), disabledFeatures));

  const outlet = <Outlet context={{ borrowers }} />;

  return (
    <div className="min-w-0">
      <CustomerContextBar picker={<div className="w-full min-w-0 sm:max-w-sm">
        <CustomerPicker customers={borrowers.options} selectedCustomerId={customerId} onSelectCustomer={selectCustomer}
          ariaLabel="Chọn KH vay" disabled={borrowers.loading || !!borrowers.error}
          placeholder={borrowers.loading ? 'Đang tải KH vay…' : `Chọn KH vay (${borrowers.options.length})`} />
        {borrowers.error && <p role="alert" className="mt-1 text-xs text-neg">{borrowers.error}</p>}
      </div>} />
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
