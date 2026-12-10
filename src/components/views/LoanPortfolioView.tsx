import React, { lazy, Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { getAutoDebtGroupInfo, computeOutstandingBalance, kunnPrincipal } from '../../lib/loanMath';
import { fmtDate, fmtMoney, todayIso } from '../../lib/utils';
import { isKunnSettled, resolveMasterHdtdNumber } from '../../lib/creditContract';
import { graceMonthOptions } from '../../lib/loanProductRules';
import { CustomerSearchBar } from '../portfolio/CustomerSearchBar';
import { CustomerSummaryHeader } from '../portfolio/CustomerSummaryHeader';
import { MasterHdtdFilterTabs } from '../portfolio/MasterHdtdFilterTabs';
import { KunnTable } from '../portfolio/KunnTable';
import { Toast } from '../Toast';
import { useLoanPortfolioController } from '../../hooks/useLoanPortfolioController';
import type { LoanContract } from '../../types';
import { useLoanWorkspaceDirectory } from '../../hooks/useCustomerProductDirectory';
import { CustomerProductPicker } from '../customers/CustomerProductPicker';
import { RADIUS_CONTROL, SECTION_LABEL, UI } from '../../lib/uiClasses';

const PaymentModal = lazy(() => import('../portfolio/PaymentModal').then(m => ({ default: m.PaymentModal })));
const KunnForm = lazy(() => import('../portfolio/KunnForm').then(m => ({ default: m.KunnForm })));
const ScheduleTab = lazy(() => import('../portfolio/ScheduleTab').then(m => ({ default: m.ScheduleTab })));
const MultiSettlementModal = lazy(() => import('../portfolio/MultiSettlementModal').then(m => ({ default: m.MultiSettlementModal })));

const ComponentFallback = () => (
  <div className="flex items-center justify-center p-8 text-ink-muted">
    <Loader2 className="w-5 h-5 animate-spin text-accent mr-2" />
    <span className="text-xs">Đang tải phân hệ...</span>
  </div>
);

export const LoanPortfolioView: React.FC = () => {
  const sharedPicker = useLoanWorkspaceDirectory();
  const {
    notification,
    portfolio,
    setNotification,
    loading,
    mainTab,
    setMainTab,
    scheduleRoute,
    selectSchedule,
    deepKunnId,
    selectedCustomerId,
    scheduleCustomerReady,
    scheduleContract,
    showForm,
    setShowForm,
    selectedMasterFilter,
    setSelectedMasterFilter,
    form,
    setForm,
    formKunnNumber,
    setFormKunnNumber,
    formLoanAmount,
    setFormLoanAmount,
    formMonthlyPrincipal,
    setFormMonthlyPrincipal,
    interestRateMode,
    setInterestRateMode,
    ratePreferential,
    setRatePreferential,
    ratePreferentialMonths,
    setRatePreferentialMonths,
    rateBase,
    setRateBase,
    rateMargin,
    setRateMargin,
    rateConditionSurcharge,
    setRateConditionSurcharge,
    rateFloor,
    setRateFloor,
    rateHistory,
    setRateHistory,
    newAdjDate,
    setNewAdjDate,
    newAdjBaseRate,
    setNewAdjBaseRate,
    newAdjMargin,
    setNewAdjMargin,
    newAdjPenalty,
    setNewAdjPenalty,
    newAdjReason,
    setNewAdjReason,
    selectedCollateralIds,
    searchCif,
    setSearchCif,
    searchName,
    setSearchName,
    searchContract,
    setSearchContract,
    isSearching,
    customerDirectory,
    foundCustomer,
    creditContracts,
    contracts,
    collaterals,
    selectedContract,
    schedules,
    allSchedulesMap,
    handleSearch,
    handleSelectContract,
    paymentModalProps,
    multiSettlementProps,
    postPrefRate,
    normalRate,
    surchargeVal,
    currentActiveRateDisplay,
    customerLimitTotals,
    kunnLoanAmountNum,
    suggestedMonthlyPrincipal,
    masterHdtdInfo,
    selectableCreditContracts,
    masterHdtdGroups,
    visibleContracts,
    settledInScopeCount,
    hiddenSettledCount,
    showSettledKunn,
    setShowSettledKunn,
    activeGroupForForm,
    matchedHdtdAmount,
    maxAllowedLoanLtv,
    applyCreditContractToForm,
    handleNewContract,
    handleSaveContract,
    handleDeleteContract,
    showNotify,
    setSelectedCustomerId,
  } = useLoanPortfolioController();

  const selectedCollaterals = collaterals.filter(c => selectedCollateralIds.includes(c.Id));
  const routeKunn = scheduleCustomerReady ? contracts.find(c => c.Id === deepKunnId) : undefined;

  const totalExistingKunnBal = activeGroupForForm ? activeGroupForForm.used : 0;
  const availBeforeThisKunn = activeGroupForForm
    ? activeGroupForForm.available
    : Math.max(0, matchedHdtdAmount - totalExistingKunnBal);
  const remainingHmtd = Math.max(0, availBeforeThisKunn - kunnLoanAmountNum);

  return (
    <div data-workspace-page className="space-y-0 font-app">
      <Toast toast={notification} onDismiss={() => setNotification(null)} />

      {!sharedPicker && <CustomerProductPicker directory={customerDirectory} label="KH vay" customer={foundCustomer}
        onSelect={setSelectedCustomerId} />}
      {!sharedPicker && <CustomerSearchBar
        searchCif={searchCif}
        setSearchCif={setSearchCif}
        searchName={searchName}
        setSearchName={setSearchName}
        searchContract={searchContract}
        setSearchContract={setSearchContract}
        isSearching={isSearching}
        handleSearch={handleSearch}
        foundCustomer={foundCustomer}
        handleClearSearch={() => {
          setSearchCif('');
          setSearchName('');
          setSearchContract('');
          setSelectedCustomerId(null);
        }}
      />}

      {/* Summary Header & Navigation Cockpit */}
      {foundCustomer && !scheduleRoute && (
        <CustomerSummaryHeader
          selectedMasterFilter={selectedMasterFilter}
          totalCreditLimit={customerLimitTotals.granted}
            outstanding={customerLimitTotals.outstanding}
            available={customerLimitTotals.available}
          handleNewContract={handleNewContract}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            {!sharedPicker && <div className="inline-flex p-1 rounded-xl bg-surface/80 border border-line/60 gap-1.5 shadow-2xs">
              <button
                type="button"
                onClick={() => setMainTab('kunn')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shadow-2xs ${
                  mainTab === 'kunn' ? 'bg-accent text-accent-ink shadow-xs' : 'text-ink-muted hover:text-ink hover:bg-surface'
                }`}
              >
                Danh sách KUNN ({visibleContracts.length})
              </button>
              <button
                type="button"
                disabled={!selectedContract}
                onClick={() => setMainTab('schedule')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shadow-2xs ${
                  mainTab === 'schedule'
                    ? 'bg-accent text-accent-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink hover:bg-surface disabled:opacity-40 disabled:cursor-not-allowed'
                }`}
              >
                Lịch trả nợ KUNN {selectedContract ? `(#${selectedContract.ContractNumber})` : ''}
              </button>
            </div>}

            <MasterHdtdFilterTabs
              masterHdtdGroups={masterHdtdGroups}
              selectedMasterFilter={selectedMasterFilter}
              setSelectedMasterFilter={setSelectedMasterFilter}
              contractsCount={contracts.length}
            />
          </div>
        </CustomerSummaryHeader>
      )}

      {/* Tab Content 1: KUNN List */}
      {foundCustomer && mainTab === 'kunn' && (
        <KunnTable
          filteredContracts={visibleContracts}
          creditContracts={creditContracts}
          selectedContract={selectedContract}
          handleSelectContract={handleSelectContract}
          allSchedulesMap={allSchedulesMap}
          getAutoDebtGroupInfo={(schs) => getAutoDebtGroupInfo(schs || [], todayIso())}
          getMasterHdtdNumber={(c) => resolveMasterHdtdNumber(c, creditContracts)}
          isSettled={isKunnSettled}
          settledCount={settledInScopeCount}
          hiddenCount={hiddenSettledCount}
          showSettled={showSettledKunn}
          onToggleShowSettled={setShowSettledKunn}
          onOpenSchedule={(c) => {
            if (sharedPicker) {
              selectSchedule(c.Id);
            } else {
              handleSelectContract(c);
              setMainTab('schedule');
            }
          }}
          getEffectiveBalanceForContract={(c) => computeOutstandingBalance(allSchedulesMap[c.Id], c)}
          loadError={portfolio.loadError}
          schedulesLoadError={portfolio.schedulesLoadError}
        />
      )}

      {scheduleRoute && (
        <div data-workspace-panel className="workspace-toolbar flex flex-wrap items-end gap-3 border-b border-line bg-panel px-4 py-3">
          <label className="block w-full min-w-0 sm:max-w-2xl">
            <span className={`${SECTION_LABEL} mb-1 block`}>KUNN</span>
            <select className={`${UI.inputStyle} ${RADIUS_CONTROL} h-9 w-full border px-3 text-xs`} value={routeKunn?.Id ?? ''}
              disabled={!scheduleCustomerReady || portfolio.customerLoading || contracts.length === 0}
              onChange={event => selectSchedule(event.target.value ? Number(event.target.value) : null)}>
              <option value="">Chọn KUNN</option>
              {scheduleCustomerReady && contracts.map(c => (
                <option key={c.Id} value={c.Id}>
                  {c.ContractNumber} · {fmtMoney(kunnPrincipal(c))} · {fmtDate(c.DisbursementDate || c.ContractStartDate)}
                  {isKunnSettled(c) && ' · Đã tất toán'}
                </option>
              ))}
            </select>
          </label>
          {selectedCustomerId === null && <p className="text-xs text-ink-muted">Chọn khách hàng vay để xem lịch trả nợ.</p>}
          {(portfolio.customerLoading || (selectedCustomerId !== null && customerDirectory.loading)) && <p role="status" className="text-xs text-ink-muted">Đang tải danh sách KUNN…</p>}
          {portfolio.loadError && <p role="alert" className="text-xs text-neg">{portfolio.loadError}</p>}
          {scheduleCustomerReady && !portfolio.customerLoading && !portfolio.loadError && deepKunnId !== null && !routeKunn &&
            <p className="text-xs text-ink-muted">Không tìm thấy KUNN cho khách hàng này.</p>}
          {scheduleCustomerReady && !portfolio.customerLoading && !portfolio.loadError && deepKunnId === null && contracts.length === 0 &&
            <p className="text-xs text-ink-muted">Khách hàng chưa có KUNN.</p>}
        </div>
      )}
      {mainTab === 'schedule' && scheduleContract && (
        <Suspense fallback={<ComponentFallback />}>
          <ScheduleTab
            loading={portfolio.scheduleLoading}
            error={portfolio.scheduleError}
            selectedContract={scheduleContract}
            schedules={schedules}
            openPaymentModal={paymentModalProps.open}
            onQuickSettleAll={paymentModalProps.quickSettleAllDue}
            onCollectPeriods={paymentModalProps.collectPeriods}
            onOpenEarlySettlement={() => multiSettlementProps.open(scheduleContract.Id)}
          />
        </Suspense>
      )}

      {/* Drawer / Modal Form for KUNN */}
      {showForm && foundCustomer && mainTab === 'kunn' && (
        <Suspense fallback={<ComponentFallback />}>
          <KunnForm
            selectedContract={selectedContract}
            foundCustomer={foundCustomer}
            setShowForm={setShowForm}
            form={form}
            setForm={setForm}
            handleSaveContract={handleSaveContract}
            handleDeleteContract={(e, id, num) => {
              e.preventDefault();
              handleDeleteContract({ Id: id, ContractNumber: num } as LoanContract);
            }}
            loading={loading}
            creditContracts={creditContracts}
            selectableCreditContracts={selectableCreditContracts}
            applyCreditContractToForm={applyCreditContractToForm}
            formCreditContract={masterHdtdInfo?.matchedCc || null}
            formKunnNumber={formKunnNumber}
            setFormKunnNumber={setFormKunnNumber}
            limit={{
              formLimitStatus: activeGroupForForm,
              kunnIssues: masterHdtdInfo?.issues || [],
              formGrantedLimit: matchedHdtdAmount,
              totalExistingKunnBalance: totalExistingKunnBal,
              availableBeforeThisKunn: availBeforeThisKunn,
              remainingHmtdLimit: remainingHmtd,
            }}
            amount={{
              formLoanAmount,
              setFormLoanAmount,
              formMonthlyPrincipal,
              setFormMonthlyPrincipal,
              suggestedMonthlyPrincipal,
            }}
            rate={{
              interestRateMode,
              setInterestRateMode,
              ratePreferential,
              setRatePreferential,
              ratePreferentialMonths,
              setRatePreferentialMonths,
              rateBase,
              setRateBase,
              rateMargin,
              setRateMargin,
              postPrefRate,
              normalRate,
              surchargeVal,
              currentActiveRateDisplay,
              rateConditionSurcharge,
              setRateConditionSurcharge,
              rateFloor,
              setRateFloor,
              rateHistory,
              setRateHistory,
            }}
            adjustment={{
              newAdjDate,
              setNewAdjDate,
              newAdjBaseRate,
              setNewAdjBaseRate,
              newAdjMargin,
              setNewAdjMargin,
              newAdjPenalty,
              setNewAdjPenalty,
              newAdjReason,
              setNewAdjReason,
            }}
            showNotify={showNotify}
            graceOptions={graceMonthOptions(form.LoanMethod)}
            selectedCollaterals={selectedCollaterals}
            maxAllowedLoanLtv={maxAllowedLoanLtv}
          />
        </Suspense>
      )}

      {/* Payment Modal */}
      {paymentModalProps.editingSchedule && selectedContract && (
        <Suspense fallback={<ComponentFallback />}>
          <PaymentModal
            editingSchedule={paymentModalProps.editingSchedule}
            selectedContract={selectedContract}
            loading={loading}
            modalActualPaidPrincipalStr={paymentModalProps.actualPaidPrincipalStr}
            setModalActualPaidPrincipalStr={paymentModalProps.setActualPaidPrincipalStr}
            modalActualPaidInterestStr={paymentModalProps.actualPaidInterestStr}
            setModalActualPaidInterestStr={paymentModalProps.setActualPaidInterestStr}
            modalPrepaidPrincipalStr={paymentModalProps.prepaidPrincipalStr}
            setModalPrepaidPrincipalStr={paymentModalProps.setPrepaidPrincipalStr}
            modalOverdueDaysStr={paymentModalProps.overdueDaysStr}
            setModalOverdueDaysStr={paymentModalProps.setOverdueDaysStr}
            modalOverdueInterestStr={paymentModalProps.overdueInterestStr}
            setModalOverdueInterestStr={paymentModalProps.setOverdueInterestStr}
            modalPaymentDate={paymentModalProps.paymentDate}
            setModalPaymentDate={paymentModalProps.setPaymentDate}
            modalIsPaid={paymentModalProps.isPaid}
            setModalIsPaid={paymentModalProps.setIsPaid}
            onClose={paymentModalProps.close}
            onSave={paymentModalProps.save}
          />
        </Suspense>
      )}

      {multiSettlementProps.isOpen && (
        <Suspense fallback={<ComponentFallback />}>
          <MultiSettlementModal
            isOpen={multiSettlementProps.isOpen}
            lines={multiSettlementProps.lines}
            drafts={multiSettlementProps.drafts}
            totals={multiSettlementProps.totals}
            failures={multiSettlementProps.failures}
            isSubmitting={multiSettlementProps.isSubmitting}
            onChangeDraft={multiSettlementProps.updateDraft}
            onSelectAll={multiSettlementProps.setAllSelected}
            onApplyDateToSelected={multiSettlementProps.applyDateToSelected}
            onClose={multiSettlementProps.close}
            onConfirm={multiSettlementProps.execute}
          />
        </Suspense>
      )}
    </div>
  );
};
