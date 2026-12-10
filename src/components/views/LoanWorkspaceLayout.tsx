import { useCallback, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { useLang } from '../../context/LanguageContext';
import { useModules } from '../../context/ModulesContext';
import { useCustomerNavigate, useSelectedCustomerId } from '../../hooks/useSelectedCustomerId';
import { kunnSchedulePath, loanSchedulePath, parseCustomerPath, screenPathFor } from '../../lib/customerRoutes';
import { canOpenPath, featureIdOfPath } from '../../lib/modules';
import { WorkspaceTabs } from '../ui/WorkspaceTabs';
import { LoanWorkspaceCustomerPicker } from '../portfolio/LoanWorkspaceCustomerPicker';
import { CustomerContextBar } from '../CustomerContextBar';
import { useCustomerProductDirectory, type LoanWorkspaceOutlet } from '../../hooks/useCustomerProductDirectory';

const ID = 'loan-workspace';

export function LoanWorkspaceLayout() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const customerId = useSelectedCustomerId();
  const [selection, setSelection] = useState<{ customerId: number; kunnId: number | null } | null>(null);
  const rememberKunn = useCallback((customerId: number, kunnId: number | null) => {
    setSelection({ customerId, kunnId });
  }, []);
  const selectCustomer = useCustomerNavigate();
  const borrowers = useCustomerProductDirectory('loan');
  const { t } = useLang();
  const { allowed, disabledFeatures } = useModules();
  const screen = featureIdOfPath(pathname);
  const scheduleOpen = screen === 'loans'
    && (parseCustomerPath(pathname)?.kunnId != null || new URLSearchParams(search).get('tab') === 'schedule');
  const active = screen === 'credit-contracts' ? 'credit-contracts' : scheduleOpen ? 'schedule' : 'loans';
  const tabs = [
    { id: 'credit-contracts', label: t('nav.creditContracts'), tone: 'accent' },
    { id: 'loans', label: t('nav.loans'), tone: 'pos' },
    { id: 'schedule', label: 'Lịch trả nợ KUNN', tone: 'warn' },
  ] as const;
  const pathFor = (id: typeof active) => {
    if (id !== 'schedule') return screenPathFor(id, customerId);
    if (customerId !== null && selection?.customerId === customerId && selection.kunnId !== null) {
      return kunnSchedulePath(customerId, selection.kunnId);
    }
    return loanSchedulePath(customerId);
  };
  const visibleTabs = tabs.filter(tab => canOpenPath(allowed, screenPathFor(tab.id === 'schedule' ? 'loans' : tab.id, customerId), disabledFeatures));
  const onSelectCustomer = (id: number | null) => {
    if (id === customerId) return;
    if (active === 'schedule') navigate(loanSchedulePath(id));
    else selectCustomer(id);
  };

  const outlet = <Outlet context={{ borrowers, rememberKunn } satisfies LoanWorkspaceOutlet} />;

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
