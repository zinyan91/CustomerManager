import React, { useState } from 'react';
import { BTN_PRIMARY } from '../../lib/uiClasses';
import { FileText, Plus } from 'lucide-react';
import { Toast } from '../Toast';
import { useCreditContractController } from '../../hooks/useCreditContractController';
import { totalsOfCreditContracts } from '../../lib/creditContract';
import { mortgagesOfCreditContract } from '../../lib/mortgageContract';
import { CreditContractFormModal } from '../creditContract/CreditContractFormModal';
import { KunnAccordionItem } from '../creditContract/KunnAccordionItem';
import { CreditContractKpiStrip } from '../creditContract/CreditContractKpiStrip';
import { WorkspacePageHeader } from '../ui/WorkspacePageHeader';
import { hdtdListState } from '../../lib/hdtdRenewal';
import { CustomerProductPicker } from '../customers/CustomerProductPicker';
import { useLoanWorkspaceDirectory } from '../../hooks/useCustomerProductDirectory';

export const CreditContractView: React.FC = () => {
  const sharedPicker = useLoanWorkspaceDirectory();
  const {
    directory,
    customer,
    loading,
    loadError,
    collaterals,
    mortgages,
    notify,
    setNotify,
    review,
    showForm,
    setShowForm,
    editing,
    form,
    setForm,
    formAmount,
    setFormAmount,
    formApprovalAmount,
    setFormApprovalAmount,
    useSharedApproval,
    setUseSharedApproval,
    selectedCollateralIds,
    setSelectedCollateralIds,
    showSettled,
    setShowSettled,
    showRenewed,
    setShowRenewed,
    renewedCount,
    summaries,
    visibleSummaries,
    closedCount,
    today,
    purposeOptions,
    tongKhaNangBaoDam,
    vuotKhaNangBaoDam,
    setSelectedCustomerId,
    handleDisburseRequest,
    openNew,
    openEdit,
    handleSave,
    onExtended,
    handleDelete,
    handleToggleCloseContract,
    getKunnsForContract,
    outstandingOf,
    closeCheck,
    renewalOptions,
    creditCapacity,
  } = useCreditContractController();

  const [expandedKunnContractIds, setExpandedKunnContractIds] = useState<number[]>([]);

  const toggleKunnAccordion = (contractId: number) => {
    setExpandedKunnContractIds(prev =>
      prev.includes(contractId) ? prev.filter(id => id !== contractId) : [...prev, contractId]
    );
  };

  const { granted: totalGranted } = totalsOfCreditContracts(summaries);
  const activeContractCount = summaries.filter(s => hdtdListState(s) === 'open').length;

  return (
    <div data-workspace-page className="space-y-0 w-full pb-8 font-app">
      <Toast toast={notify} onDismiss={() => setNotify(null)} />

      <WorkspacePageHeader
        title="Hợp đồng tín dụng"
        icon={FileText}
        actions={customer && !loading && (
          <button type="button" onClick={openNew} className={`${BTN_PRIMARY} text-xs px-4 py-2 inline-flex items-center gap-1.5 cursor-pointer`}>
            <Plus className="w-4 h-4" />
            <span>Tạo hợp đồng</span>
          </button>
        )}
      />

      {!sharedPicker && <CustomerProductPicker directory={directory} label="KH vay" customer={customer}
        onSelect={setSelectedCustomerId} className="sticky top-0 z-30 bg-panel" />}
      {customer && (
        <>
          <CreditContractKpiStrip
            totalGranted={totalGranted}
            activeContractCount={activeContractCount}
            totalContractCount={summaries.length}
            capacity={creditCapacity}
          />
          <div data-workspace-panel className="bg-panel">
            {(closedCount > 0 || renewedCount > 0) && (
              <div className="workspace-toolbar flex flex-wrap items-center justify-end gap-4 px-4 py-3 border-b border-line">
                {renewedCount > 0 && (
                  <label className="text-[11px] font-semibold text-ink-muted flex items-center space-x-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showRenewed}
                      onChange={e => setShowRenewed(e.target.checked)}
                      className="rounded border-line text-accent focus:ring-accent"
                    />
                    <span>Hiện {renewedCount} HĐTD đã tái tục</span>
                  </label>
                )}
                {closedCount > 0 && (
                  <label className="text-[11px] font-semibold text-ink-muted flex items-center space-x-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showSettled}
                      onChange={e => setShowSettled(e.target.checked)}
                      className="rounded border-line text-accent focus:ring-accent"
                    />
                    <span>Hiện {closedCount} HĐTD đã tất toán</span>
                  </label>
                )}
              </div>
            )}

            {loadError ? (
              <div className="py-10 px-4 text-xs text-neg"><span role="alert">{loadError}</span></div>
            ) : loading ? (
              <p role="status" className="px-4 py-8 text-center text-xs text-ink-muted">Đang tải hợp đồng tín dụng…</p>
            ) : visibleSummaries.length === 0 ? (
              <div className="text-center py-10 text-ink-faint text-xs space-y-2">
                <p>
                  {summaries.length === 0
                    ? 'Khách hàng này chưa có Hợp đồng tín dụng nào.'
                    : 'Không có HĐTD nào đang dùng.'}
                </p>
                <button
                  type="button"
                  onClick={openNew}
                  className="text-accent hover:underline font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Bấm vào đây để tạo HĐTD đầu tiên
                </button>
              </div>
            ) : (
              <div className="space-y-0">
                {visibleSummaries.map(contractSummary => (
                  <KunnAccordionItem
                    key={contractSummary.contract.Id}
                    contractSummary={contractSummary}
                    collaterals={collaterals}
                    isExpanded={expandedKunnContractIds.includes(contractSummary.contract.Id)}
                    onToggleExpand={() => toggleKunnAccordion(contractSummary.contract.Id)}
                    getKunnsForContract={getKunnsForContract}
                    outstandingOf={outstandingOf}
                    onDisburse={handleDisburseRequest}
                    onExtended={onExtended}
                    onEdit={openEdit}
                    onDelete={handleDelete}
                    onToggleClose={handleToggleCloseContract}
                    mortgageNumbers={mortgagesOfCreditContract(contractSummary.contract.Id, mortgages).map(m => m.MortgageNumber)}
                    today={today}
                  />
                ))}
              </div>
            )}
          </div>
        </>
      )}

      <CreditContractFormModal
        review={review}
        isOpen={showForm}
        editing={editing}
        form={form}
        setForm={setForm}
        formAmount={formAmount}
        setFormAmount={setFormAmount}
        formApprovalAmount={formApprovalAmount}
        setFormApprovalAmount={setFormApprovalAmount}
        useSharedApproval={useSharedApproval}
        setUseSharedApproval={setUseSharedApproval}
        selectedCollateralIds={selectedCollateralIds}
        setSelectedCollateralIds={setSelectedCollateralIds}
        collaterals={collaterals}
        purposeOptions={purposeOptions}
        tongKhaNangBaoDam={tongKhaNangBaoDam}
        vuotKhaNangBaoDam={vuotKhaNangBaoDam}
        closeCheck={closeCheck}
        renewalOptions={renewalOptions}
        onSave={handleSave}
        onClose={() => setShowForm(false)}
      />
    </div>
  );
};
