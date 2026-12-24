import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import type { Customer } from '../../types';
import { isCustomerArchived, customerManagerCode } from '../../lib/customerStatus';
import { fmtDate, formatNationalId, parseNationalIdInput, formatPhoneNumber } from '../../lib/utils';
import {
  Search, Plus, UserCheck, Users, Phone, X
} from 'lucide-react';
import { Toast } from '../Toast';
import { DataTable, type ColumnDef } from '../ui/DataTable';
import { DepositTransferDialog } from '../customers/DepositTransferDialog';
import { CustomerRowActions } from '../customers/CustomerRowActions';
import { CustomerProgressCell } from '../customers/CustomerProgressCell';
import { useCustomerProgress } from '../../hooks/useCustomerProgress';
import { useCustomerListController, type CustomerPortfolioTab } from '../../hooks/useCustomerListController';
import { CustomerDrawerForm } from '../customer/CustomerDrawerForm';
import { customerPath, customerProfilePath, parseNumericId } from '../../lib/customerRoutes';
import { useSelectedCustomerId } from '../../hooks/useSelectedCustomerId';
import { ROUTE_OF } from '../../lib/routes';
import { useUserScope } from '../../context/UserScopeContext';
import { useAuth } from '../../context/AuthContext';
import { BTN_PRIMARY } from '../../lib/uiClasses';
import { WorkspacePageHeader } from '../ui/WorkspacePageHeader';
import { Select } from '../ui/Field';
import { CustomerListSummaryStrip } from '../customers/CustomerListSummaryStrip';
import { WorkspaceTabs } from '../ui/WorkspaceTabs';

import { useOptionalModules } from '../../context/ModulesContext';
import { belongsToCredit } from '../../lib/creditCustomers';
import { depositCustomersPath, pledgePath } from '../../lib/depositRoutes';

const PORTFOLIO_TABS = [
  { id: 'loan', label: 'KH vay' },
  { id: 'deposit', label: 'KH tiền gửi' },
  { id: 'pledge', label: 'KH cầm cố' },
  { id: 'unclassified', label: 'KH chưa phân loại' },
] as const;

export const CustomerListView: React.FC<{ deposits?: boolean }> = ({ deposits = false }) => {
  const modules = useOptionalModules();
  const credit = !modules || modules.allowed.includes('credit');
  const tabs = PORTFOLIO_TABS.filter(({ id }) => deposits
    ? id === 'deposit' || (credit && id === 'pledge')
    : id === 'loan' || id === 'unclassified');
  const { can, user } = useAuth();
  const canEdit = credit && can('customer.edit');
  const { selectedUserId, selectedUser, setSelectedUserId } = useUserScope();
  const scopeBannerLabel =
    selectedUserId === 'all' ? 'Tất cả tài khoản' : selectedUserId === 'unassigned' ? 'Chưa phân công' : selectedUser?.fullName || 'Tài khoản đã chọn';
  const {
    loading,
    loadError,
    portfolioTab,
    setPortfolioTab,
    depositStaff,
    onDepositTransferred,
    depositOnly,
    classification,
    managerCode,
    managerCodes,
    setManagerCode,
    selectedCustomer,
    isDrawerOpen,
    setIsDrawerOpen,
    drawerTab,
    setDrawerTab,
    searchCif,
    setSearchCif,
    searchName,
    setSearchName,
    searchNationalId,
    setSearchNationalId,
    formState,
    statusFilter,
    setStatusFilter,
    statusCounts,
    visibleCustomers,
    customers,
    archiving,
    notification,
    setNotification,
    fetchCustomers,
    toggleArchived,
    openDrawerForCreate,
    openDrawerForEdit,
    handleSaveCustomer,
    handleDeleteCustomer,
    parseAndApplySnippet,
  } = useCustomerListController(deposits ? 'deposit' : 'loan', deposits && !credit);
  const [transferTarget, setTransferTarget] = useState<Customer | null>(null);
  const canTransfer = portfolioTab === 'deposit' && credit && can('customer.assign');
  const productPath = (id: number) => portfolioTab === 'pledge' ? pledgePath(id) : customerPath('savings-pledge', id);

  const customerIds = useMemo(() => deposits ? [] : visibleCustomers.map(c => c.Id), [deposits, visibleCustomers]);
  const { progress: progressMap, error: progressError } = useCustomerProgress(customerIds);

  const navigate = useNavigate();
  const openCustomer = (customer: Customer) => {
    if (deposits) navigate(productPath(customer.Id));
    else openDrawerForEdit(customer);
  };
  const [params] = useSearchParams();
  const scopedId = useSelectedCustomerId();
  const profileCustomerId = deposits ? parseNumericId(params.get('profile')) : scopedId;
  const fromPledge = params.get('tab') === 'pledge';
  const [profileAppliedFor, setProfileAppliedFor] = useState<number | null>(null);

  useEffect(() => {
    if (profileCustomerId === null) {
      if (profileAppliedFor !== null) setProfileAppliedFor(null);
      return;
    }
    if (profileAppliedFor === profileCustomerId) return;
    const c = customers.find(x => x.Id === profileCustomerId);
    if (!c) return;
    const info = classification.get(c.Id);
    if (!deposits && !belongsToCredit(info)) {
      navigate(`${depositCustomersPath}?profile=${c.Id}`, { replace: true });
      return;
    }
    if (deposits) {
      if (!info?.HasDeposit && !info?.HasPledge) return;
      setPortfolioTab(info.HasPledge && (fromPledge || !info.HasDeposit) ? 'pledge' : 'deposit');
    }
    setStatusFilter(isCustomerArchived(c) ? 'archived' : 'active');
    setProfileAppliedFor(profileCustomerId);
    openDrawerForEdit(c);
  }, [profileCustomerId, profileAppliedFor, customers, classification, deposits, fromPledge, navigate, setPortfolioTab, openDrawerForEdit, setStatusFilter]);

  useEffect(() => {
    if (profileCustomerId === null) return;
    if (profileAppliedFor !== profileCustomerId) return;
    if (isDrawerOpen) return;
    navigate(deposits ? depositCustomersPath : ROUTE_OF.customers, { replace: true });
  }, [profileCustomerId, profileAppliedFor, isDrawerOpen, navigate, deposits]);

  const khlqCount = useMemo(() => {
    return visibleCustomers.filter(c => !!c.SpouseName || !!c.CifKhlq).length;
  }, [visibleCustomers]);

  return (
    <div data-workspace-page className="space-y-0 w-full font-app pb-8">
      <Toast toast={notification} onDismiss={() => setNotification(null)} />

      <WorkspacePageHeader
        title="Danh sách khách hàng"
        icon={UserCheck}
        actions={canEdit && (
          <button type="button" onClick={openDrawerForCreate} className={`${BTN_PRIMARY} text-xs px-4 py-2 inline-flex items-center gap-1.5 cursor-pointer`}>
            <Plus className="w-4 h-4" />
            <span>Thêm khách hàng mới</span>
          </button>
        )}
      />

      {/* Banner thông báo phạm vi tài khoản đang xem (dành cho Admin) */}
      {can('scope.switch') && user && selectedUserId !== user.id && (
        <div data-workspace-panel className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-line text-xs">
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 rounded-lg bg-accent-soft text-accent">
              <Users className="w-4 h-4" />
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-ink-muted">Đang xem dữ liệu của:</span>
              <span className="font-bold text-ink">{scopeBannerLabel}</span>
              <span className="px-2 py-0.5 rounded-full bg-accent/15 text-accent font-mono text-[10px] font-bold">
                {visibleCustomers.length} khách hàng
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedUserId(user.id)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-line bg-panel hover:bg-surface text-ink text-xs font-semibold cursor-pointer shadow-2xs transition-all"
            title="Quay lại xem dữ liệu của chính mình"
          >
            <X className="w-3.5 h-3.5 text-ink-muted" />
            <span>Về tài khoản của tôi</span>
          </button>
        </div>
      )}

      <WorkspaceTabs<CustomerPortfolioTab> tabs={tabs} active={portfolioTab} onSelect={setPortfolioTab}
        label="Danh mục khách hàng" idPrefix="customer-portfolio" wrap />
      <div role="tabpanel" id={`customer-portfolio-panel-${portfolioTab}`}
        aria-labelledby={`customer-portfolio-tab-${portfolioTab}`}>
      <CustomerListSummaryStrip
        counts={statusCounts}
        status={statusFilter}
        relatedCount={khlqCount}
        onStatusChange={setStatusFilter}
      />

      <div data-workspace-panel className="bg-panel">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchCustomers();
            }}
            className="workspace-toolbar grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1fr)_minmax(13rem,1.2fr)_auto] gap-2.5 px-4 py-3 border-b border-line"
          >
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
              <input
                type="text"
                aria-label="Mã CIF"
                placeholder="Mã CIF..."
                value={searchCif}
                onChange={(e) => setSearchCif(e.target.value)}
                className="h-9 w-full pl-8 pr-7 py-2 rounded-[var(--r-control)] border border-line bg-surface text-xs text-ink placeholder:text-ink-faint focus:outline-none focus:border-accent transition-colors"
              />
              {searchCif && (
                <button
                  type="button"
                  aria-label="Xóa CIF"
                  onClick={() => setSearchCif('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-faint hover:text-ink"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="relative">
              <input
                type="text"
                aria-label="Họ tên khách hàng"
                placeholder="Họ tên Khách hàng..."
                value={searchName}
                onChange={(e) => setSearchName(e.target.value)}
                className="h-9 w-full px-3 py-2 rounded-[var(--r-control)] border border-line bg-surface text-xs text-ink placeholder:text-ink-faint focus:outline-none focus:border-accent transition-colors"
              />
              {searchName && (
                <button
                  type="button"
                  aria-label="Xóa họ tên"
                  onClick={() => setSearchName('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-faint hover:text-ink"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="relative">
              <input
                type="text"
                aria-label="Số CCCD"
                placeholder="Số CCCD..."
                value={formatNationalId(searchNationalId)}
                onChange={(e) => setSearchNationalId(parseNationalIdInput(e.target.value))}
                className="h-9 w-full px-3 py-2 rounded-[var(--r-control)] border border-line bg-surface text-xs text-ink placeholder:text-ink-faint focus:outline-none focus:border-accent transition-colors"
              />
              {searchNationalId && (
                <button
                  type="button"
                  aria-label="Xóa CCCD"
                  onClick={() => setSearchNationalId('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-faint hover:text-ink"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
            {portfolioTab === 'deposit' ? (
              <Select aria-label="Nhân sự giao dịch" className="h-9 w-full min-w-0" value={managerCode} onChange={event => setManagerCode(event.target.value)}>
                <option value="">Tất cả nhân sự giao dịch</option>
                <option value="none">Chưa phân công giao dịch</option>
                {depositStaff.options.map(officer => <option key={officer.code} value={officer.code}>{officer.name}</option>)}
              </Select>
            ) : (
              <Select aria-label="Mã CBQL" className="h-9 w-full min-w-0 scheme-light dark:scheme-dark" value={managerCode} onChange={event => setManagerCode(event.target.value)}>
                <option value="">Tất cả Mã CBQL</option>
                <option value="none">Chưa có Mã CBQL</option>
                {managerCode && managerCode !== 'none' && !managerCodes.includes(managerCode) && <option value={managerCode}>{managerCode}</option>}
                {managerCodes.map(cif => <option key={cif} value={cif}>{cif}</option>)}
              </Select>
            )}
            <button type="submit" className={`${BTN_PRIMARY} inline-flex h-9 items-center justify-center gap-1.5 px-5 text-xs sm:col-span-2 lg:col-span-1`}>
              <Search className="size-4" aria-hidden="true" />
              Tìm
            </button>
          </form>

        {/* Bảng Dữ Liệu Khách Hàng Adaptive Table */}
        <div className="overflow-x-auto">
          {loading ? (
            <div className="flex items-center justify-center p-16 text-ink-faint text-xs">
              <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-accent mr-3"></div>
              <span>Đang tải dữ liệu khách hàng...</span>
            </div>
          ) : loadError ? (
            <p role="alert" className="p-4 text-sm text-neg">{loadError}</p>
          ) : (
            <DataTable
              rows={visibleCustomers}
              rowKey={c => c.Id}
              onRowClick={openCustomer}
              isSelected={c => selectedCustomer?.Id === c.Id}
              emptyText={statusFilter === 'archived'
                ? 'Chưa có hồ sơ nào được lưu trữ.'
                : 'Không tìm thấy khách hàng nào.'}
              cardTitle={c => c.FullName}
              cardSubtitle={c => c.CifKh}
              className="[&_th:last-child]:w-px"
              actions={c => (
                <CustomerRowActions
                  name={c.FullName}
                  mainLabel={deposits ? (portfolioTab === 'pledge' ? 'Xem cầm cố' : 'Xem tiền gửi') : canEdit ? 'Sửa' : 'Xem hồ sơ'}
                  onMain={() => navigate(deposits ? productPath(c.Id) : customerProfilePath(c.Id))}
                  onTransfer={canTransfer && !isCustomerArchived(c) ? () => setTransferTarget(c) : undefined}
                  onProfile={deposits && !depositOnly.has(c.Id) && credit
                    ? () => navigate(`${depositCustomersPath}?profile=${c.Id}&tab=${portfolioTab}`) : undefined}
                  onArchive={canEdit && !depositOnly.has(c.Id) ? () => toggleArchived(c) : undefined}
                  archived={isCustomerArchived(c)}
                  archiving={archiving === c.Id}
                  canEdit={canEdit}
                />
              )}
              columns={([
                {
                  key: 'cif',
                  label: 'Mã CIF',
                  priority: 1,
                  render: c => (
                    <span className="font-mono text-xs text-accent font-bold tracking-tight">
                      {c.CifKh}
                    </span>
                  )
                },
                {
                  key: 'kh',
                  label: 'Họ và tên khách hàng',
                  priority: 1,
                  render: c => (
                    <span className="font-bold text-ink text-xs group-hover:text-accent transition-colors">
                      {c.FullName}
                    </span>
                  )
                },
                {
                  key: 'officer-code',
                  label: portfolioTab === 'deposit' ? 'Nhân sự giao dịch' : 'Mã CBQL',
                  priority: portfolioTab === 'deposit' ? 1 : 2,
                  render: c => portfolioTab === 'deposit'
                    ? depositStaff.byCustomer.get(c.Id)?.name || '—'
                    : <span className="font-mono tabular-nums">{customerManagerCode(c) || '—'}</span>,
                },
                {
                  key: 'sdt',
                  label: 'Số điện thoại',
                  priority: 2,
                  render: c => c.Phone ? (
                    <a
                      href={`tel:${c.Phone.replace(/\s+/g, '')}`}
                      onClick={(e) => e.stopPropagation()}
                      className="font-mono text-ink-muted hover:text-accent flex items-center gap-1 text-xs"
                    >
                      <Phone className="w-3 h-3 text-ink-faint" />
                      <span>{formatPhoneNumber(c.Phone)}</span>
                    </a>
                  ) : (
                    <span className="text-ink-faint font-mono">—</span>
                  )
                },
                {
                  key: 'cccd',
                  label: 'Số CCCD',
                  priority: 2,
                  render: c => (
                    <div>
                      <div className="font-mono text-ink-muted text-xs font-semibold">
                        {formatNationalId(c.NationalId) || '—'}
                      </div>
                      {(c.IdCardIssueDate || c.IdCardIssuePlace) && (
                        <div className="text-[10px] text-ink-faint flex flex-wrap items-center gap-1 mt-0.5" title={`Cấp ngày: ${c.IdCardIssueDate ? fmtDate(c.IdCardIssueDate) : '—'} | Nơi cấp: ${c.IdCardIssuePlace || '—'}`}>
                          {c.IdCardIssueDate && <span>Cấp: {fmtDate(c.IdCardIssueDate)}</span>}
                          {c.IdCardIssueDate && c.IdCardIssuePlace && <span>•</span>}
                          {c.IdCardIssuePlace && <span className="truncate max-w-[140px]">{c.IdCardIssuePlace}</span>}
                        </div>
                      )}
                    </div>
                  )
                },
                {
                  key: 'tienDo',
                  label: 'Tiến độ hồ sơ',
                  priority: 1,
                  render: c => <CustomerProgressCell progress={progressMap?.get(c.Id) ?? null} error={progressError} />
                },
                {
                  key: 'luuTru',
                  label: 'Ngày lưu trữ',
                  priority: 2,
                  align: 'center',
                  render: c => isCustomerArchived(c) ? (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold border bg-panel-muted border-line text-ink-faint whitespace-nowrap">
                      {fmtDate(String(c.ArchivedAt).slice(0, 10))}
                    </span>
                  ) : (
                    <span className="text-ink-faint">–</span>
                  )
                },
              ] as ColumnDef<Customer>[]).filter(col =>
                !(statusFilter === 'active' && col.key === 'luuTru')
                && !(deposits && col.key === 'tienDo'),
              )}
            />
          )}
        </div>
      </div>
      </div>

      {canTransfer && transferTarget && <DepositTransferDialog
        customer={transferTarget}
        previous={depositStaff.assignments.get(transferTarget.Id) ?? null}
        currentName={depositStaff.byCustomer.get(transferTarget.Id)?.name}
        onClose={() => setTransferTarget(null)}
        onTransferred={recipient => {
          onDepositTransferred(transferTarget, recipient.Code, recipient.Name);
          setTransferTarget(null);
        }}
      />}
      <CustomerDrawerForm
        isOpen={isDrawerOpen}
        primaryLabel={deposits ? 'Khách hàng' : 'KH vay'}
        onClose={() => setIsDrawerOpen(false)}
        selectedCustomer={selectedCustomer}
        drawerTab={drawerTab}
        setDrawerTab={setDrawerTab}
        formState={formState}
        onSave={handleSaveCustomer}
        onDelete={handleDeleteCustomer}
        onParseSnippet={parseAndApplySnippet}
        readOnly={!canEdit}
        canDelete={can('customer.deleteForever')}
        onArchive={canEdit && selectedCustomer ? () => toggleArchived(selectedCustomer) : undefined}
        archiving={archiving === selectedCustomer?.Id}
      />
    </div>
  );
};
