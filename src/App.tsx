import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router';
import { AppLayout } from './components/AppLayout';
import { LegacyHubRedirect } from './components/hub/LegacyHubRedirect';
import { ViewSkeleton } from './components/SkeletonLoader';
import { LoanWorkspaceLayout } from './components/views/LoanWorkspaceLayout';
import { movedDestination } from './lib/movedDestination';
import { depositCustomersPath, pledgePath } from './lib/depositRoutes';
import { ROUTE_OF, DEFAULT_ROUTE } from './lib/routes';

const DashboardView = lazy(() => import('./components/views/DashboardView').then(m => ({ default: m.DashboardView })));
const KpiForecastView = lazy(() => import('./components/views/KpiForecastView').then(m => ({ default: m.KpiForecastView })));
const CustomerListView = lazy(() => import('./components/views/CustomerListView').then(m => ({ default: m.CustomerListView })));
const DisbursementPayeeListView = lazy(() => import('./components/views/DisbursementPayeeListView').then(m => ({ default: m.DisbursementPayeeListView })));
const LoanPortfolioView = lazy(() => import('./components/views/LoanPortfolioView').then(m => ({ default: m.LoanPortfolioView })));
const CreditContractView = lazy(() => import('./components/views/CreditContractView').then(m => ({ default: m.CreditContractView })));
const CollateralView = lazy(() => import('./components/views/CollateralView').then(m => ({ default: m.CollateralView })));
const SavingsPledgeView = lazy(() => import('./components/views/SavingsPledgeView').then(m => ({ default: m.SavingsPledgeView })));
const MortgageContractView = lazy(() => import('./components/views/MortgageContractView').then(m => ({ default: m.MortgageContractView })));
const CardContractView = lazy(() => import('./components/views/CardContractView').then(m => ({ default: m.CardContractView })));
const CalculatorView = lazy(() => import('./components/views/CalculatorView').then(m => ({ default: m.CalculatorView })));
const SettingsView = lazy(() => import('./components/views/SettingsView').then(m => ({ default: m.SettingsView })));
const PostLoanControlView = lazy(() => import('./components/views/PostLoanControlView').then(m => ({ default: m.PostLoanControlView })));
const BusinessPlanView = lazy(() => import('./components/views/BusinessPlanView').then(m => ({ default: m.BusinessPlanView })));
const XmlViewer = lazy(() => import('./components/XmlViewer').then(m => ({ default: m.XmlViewer })));
const CorporateFinancialView = lazy(() => import('./components/views/CorporateFinancialView').then(m => ({ default: m.CorporateFinancialView })));
const InventoryView = lazy(() => import('./components/views/InventoryView').then(m => ({ default: m.InventoryView })));
const ShoppingChecklistView = lazy(() => import('./components/views/ShoppingChecklistView').then(m => ({ default: m.ShoppingChecklistView })));
const PurchaseStatementView = lazy(() => import('./components/views/PurchaseStatementView').then(m => ({ default: m.PurchaseStatementView })));
const RetailInvoiceView = lazy(() => import('./components/views/RetailInvoiceView').then(m => ({ default: m.RetailInvoiceView })));
const ConstructionEstimateView = lazy(() => import('./components/views/ConstructionEstimateView').then(m => ({ default: m.ConstructionEstimateView })));
const ToiProjectionView = lazy(() => import('./components/views/ToiProjectionView').then(m => ({ default: m.ToiProjectionView })));

function AppLanding() {
  return <Navigate to={DEFAULT_ROUTE} replace />;
}

function OpenApplication({ href }: { href: string }) {
  useEffect(() => { window.location.replace(href); }, [href]);
  return <a href={href}>{href}</a>;
}

export function App() {
  const href = movedDestination(useLocation());
  if (href) return <OpenApplication href={href} />;
  return (
    <Routes>
      {/* Giao diện CRM chính có Sidebar hệ thống */}
      <Route element={<AppLayout />}>
        <Route path={ROUTE_OF.hub} element={<Suspense fallback={<ViewSkeleton />}><LegacyHubRedirect /></Suspense>} />
        <Route path="/hub/estimate" element={<Suspense fallback={<ViewSkeleton />}><ConstructionEstimateView /></Suspense>} />
        <Route path="/hub/toi" element={<Suspense fallback={<ViewSkeleton />}><ToiProjectionView /></Suspense>} />
        <Route path="/hub/disbursement" element={<Suspense fallback={<ViewSkeleton />}><DisbursementPayeeListView /></Suspense>} />
        <Route path={ROUTE_OF['xml-viewer']} element={<Navigate to="/hub/xml-viewer" replace />} />
        <Route path="/hub/xml-viewer" element={<Suspense fallback={<ViewSkeleton />}><XmlViewer /></Suspense>} />
        <Route path="/hub/corporate-financial" element={<Suspense fallback={<ViewSkeleton />}><CorporateFinancialView /></Suspense>} />
        <Route path="/hub/shopping" element={<Suspense fallback={<ViewSkeleton />}><ShoppingChecklistView /></Suspense>} />
        <Route path="/hub/invoice" element={<Suspense fallback={<ViewSkeleton />}><RetailInvoiceView /></Suspense>} />
        <Route path="/hub/statement" element={<Suspense fallback={<ViewSkeleton />}><PurchaseStatementView /></Suspense>} />
        <Route index element={<AppLanding />} />
        <Route path={ROUTE_OF.dashboard} element={<Suspense fallback={<ViewSkeleton />}><DashboardView /></Suspense>} />
        <Route path="/kpi-forecast" element={<Suspense fallback={<ViewSkeleton />}><KpiForecastView /></Suspense>} />
        <Route path="/kpi-dot" element={<Navigate to="/kpi-forecast?tab=dot" replace />} />
        <Route path={depositCustomersPath} element={<Suspense fallback={<ViewSkeleton />}><CustomerListView key="deposit" deposits /></Suspense>} />
        <Route path={`${pledgePath()}/:customerId?`} element={<Suspense fallback={<ViewSkeleton />}><SavingsPledgeView /></Suspense>} />
        <Route path={ROUTE_OF.customers} element={<Suspense fallback={<ViewSkeleton />}><CustomerListView /></Suspense>} />
        <Route path={ROUTE_OF.disbursement} element={<Navigate to="/hub/disbursement" replace />} />
        <Route element={<LoanWorkspaceLayout />}>
          <Route path={ROUTE_OF['credit-contracts']} element={<Suspense fallback={<ViewSkeleton />}><CreditContractView /></Suspense>} />
          <Route path={ROUTE_OF.loans} element={<Suspense fallback={<ViewSkeleton />}><LoanPortfolioView /></Suspense>} />
          <Route path={`/customers/:customerId${ROUTE_OF['credit-contracts']}`} element={<Suspense fallback={<ViewSkeleton />}><CreditContractView /></Suspense>} />
          <Route path={`/customers/:customerId${ROUTE_OF.loans}`} element={<Suspense fallback={<ViewSkeleton />}><LoanPortfolioView /></Suspense>} />
          <Route path={`/customers/:customerId${ROUTE_OF.loans}/:kunnId/schedule`} element={<Suspense fallback={<ViewSkeleton />}><LoanPortfolioView /></Suspense>} />
        </Route>
        <Route path={ROUTE_OF.collaterals} element={<Suspense fallback={<ViewSkeleton />}><CollateralView /></Suspense>} />
        <Route path={ROUTE_OF['mortgage-contracts']} element={<Suspense fallback={<ViewSkeleton />}><MortgageContractView /></Suspense>} />
        <Route path={ROUTE_OF['savings-pledge']} element={<Suspense fallback={<ViewSkeleton />}><SavingsPledgeView /></Suspense>} />
        <Route path={ROUTE_OF['credit-cards']} element={<Suspense fallback={<ViewSkeleton />}><CardContractView /></Suspense>} />
        <Route path={ROUTE_OF.calculators} element={<Suspense fallback={<ViewSkeleton />}><CalculatorView /></Suspense>} />
        <Route path={ROUTE_OF['business-plan']} element={<Suspense fallback={<ViewSkeleton />}><BusinessPlanView /></Suspense>} />
        <Route path={ROUTE_OF['corporate-financial']} element={<Navigate to="/hub/corporate-financial" replace />} />
        <Route path={ROUTE_OF.inventory} element={<Suspense fallback={<ViewSkeleton />}><InventoryView /></Suspense>} />
        <Route path={ROUTE_OF['post-loan']} element={<Suspense fallback={<ViewSkeleton />}><PostLoanControlView /></Suspense>} />
        <Route path={ROUTE_OF.settings} element={<Suspense fallback={<ViewSkeleton />}><SettingsView /></Suspense>} />
        <Route path={ROUTE_OF['shopping-checklist']} element={<Navigate to="/hub/shopping" replace />} />
        <Route path={ROUTE_OF['retail-invoice']} element={<Navigate to="/hub/invoice" replace />} />
        <Route path={ROUTE_OF['purchase-statement']} element={<Navigate to="/hub/statement" replace />} />
        <Route path={`/customers/:customerId${ROUTE_OF.collaterals}`} element={<Suspense fallback={<ViewSkeleton />}><CollateralView /></Suspense>} />
        <Route path={`/customers/:customerId${ROUTE_OF['mortgage-contracts']}`} element={<Suspense fallback={<ViewSkeleton />}><MortgageContractView /></Suspense>} />
        <Route path={`/customers/:customerId${ROUTE_OF['savings-pledge']}`} element={<Suspense fallback={<ViewSkeleton />}><SavingsPledgeView /></Suspense>} />
        <Route path={`/customers/:customerId${ROUTE_OF['credit-cards']}`} element={<Suspense fallback={<ViewSkeleton />}><CardContractView /></Suspense>} />
        <Route path={`/customers/:customerId${ROUTE_OF['post-loan']}`} element={<Suspense fallback={<ViewSkeleton />}><PostLoanControlView /></Suspense>} />
        <Route path="/customers/:customerId/profile" element={<Suspense fallback={<ViewSkeleton />}><CustomerListView /></Suspense>} />
        <Route path="*" element={<AppLanding />} />
      </Route>
    </Routes>
  );
}

export default App;
