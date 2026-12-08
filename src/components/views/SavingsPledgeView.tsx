import { PiggyBank, Plus } from 'lucide-react';
import { WorkspacePageHeader } from '../ui/WorkspacePageHeader';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/Tabs';
import { Button } from '../ui/Button';
import { ErrorState, LoadingState } from '../ui/FeedbackStates';
import { Toast } from '../Toast';
import { fmtDate, fmtNumber } from '../../lib/utils';
import { useSavingsPledgeController, type SavingsPledgeTab } from '../../hooks/useSavingsPledgeController';
import { SavingsPledgeKpis, type KpiItem } from '../savingsPledge/SavingsPledgeKpis';
import { SavingsPortfolioWorkspace } from '../savingsPledge/SavingsPortfolioWorkspace';
import { SavingsBookDetail } from '../savingsPledge/SavingsBookDetail';
import { PledgeLoanTable } from '../savingsPledge/PledgeLoanTable';
import { PledgeLoanDetail } from '../savingsPledge/PledgeLoanDetail';
import { SavingsBookForm } from '../savingsPledge/SavingsBookForm';
import { PledgeLoanForm } from '../savingsPledge/PledgeLoanForm';
import { RepaymentDialog } from '../savingsPledge/RepaymentDialog';
import { CustomerProductPicker } from '../customers/CustomerProductPicker';

const money = (v: number) => <>{fmtNumber(v)} <span className="text-[11px] font-normal text-ink-muted">VNĐ</span></>;
const daysLeft = (d: number | null) => (d === null ? undefined : d < 0 ? `quá ${-d} ngày` : `còn ${d} ngày`);

export function SavingsPledgeView() {
  const c = useSavingsPledgeController();
  const { loanKpis: lk } = c;
  const loanKpis: KpiItem[] = [
    { label: 'Dư nợ cầm cố', value: money(lk.outstanding), sub: `${lk.activeCount} khoản đang vay`, tone: 'accent' },
    { label: 'Lãi dồn tích đến hôm nay', value: money(lk.accruedToday), sub: `Tính đến ${fmtDate(c.today)}`, tone: 'accent' },
    { label: 'Phải trả khi đến hạn', value: money(lk.dueTotal), sub: 'Gốc + lãi cả kỳ', tone: 'accent' },
    { label: 'Đến hạn gần nhất', value: lk.nextDue ? fmtDate(lk.nextDue) : '—', sub: daysLeft(lk.daysToNextDue), tone: lk.daysToNextDue !== null && lk.daysToNextDue < 0 ? 'neg' : 'warn' },
  ];
  const openBookCount = c.portfolioRows.filter(row => !row.manualBook?.IsClosed).length;
  const openLoanCount = c.loanRows.filter((r) => !r.loan.IsClosed).length;

  return (
    <div data-workspace-page className="space-y-0 w-full pb-8 font-app">
      <Toast toast={c.notification} onDismiss={() => c.setNotification(null)} />

      <WorkspacePageHeader
        title={c.depositOnly ? 'Tiền gửi' : 'Huy động & Cầm cố'}
        icon={PiggyBank}
        actions={c.customer && (
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={c.bookForm.openNew}>Thêm sổ tiết kiệm</Button>
            {c.pledgeCustomer && <Button size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={() => c.loanForm.openNew()}>Tạo khoản vay cầm cố</Button>}
          </div>
        )}
      />

        <Tabs value={c.tab} onValueChange={(v) => c.setTab(v as SavingsPledgeTab)}>
          <div data-workspace-panel className="workspace-toolbar px-4 py-2 border-b border-line">
            <TabsList>
              <TabsTrigger value="savings">Sổ tiết kiệm ({openBookCount})</TabsTrigger>
              {!c.depositOnly && <TabsTrigger value="loans">Khoản vay cầm cố ({openLoanCount})</TabsTrigger>}
            </TabsList>
          </div>

          <TabsContent value="savings">
            {c.depositOnly && <CustomerProductPicker directory={c.depositDirectory} label="KH tiền gửi" customer={c.customer}
              onSelect={c.setSelectedCustomerId} />}
            {c.deposit.error || c.portfolio.error ? <div data-workspace-panel className="bg-panel p-4">
              <ErrorState title="Không tải được sổ tiết kiệm" message={<span role="alert">{c.deposit.error || c.portfolio.error}</span>}
                onRetry={c.deposit.error ? c.deposit.reload : c.portfolio.reload} />
            </div> : c.deposit.loading || (c.portfolio.loading && c.portfolioRows.length === 0) ? <LoadingState /> : c.portfolioRows.length === 0 ? (
              <div data-workspace-panel className="bg-panel text-center py-10 text-xs text-ink-muted space-y-2">
                <p>Chưa có sổ tiết kiệm.</p>
              </div>
            ) : (
              <div data-workspace-panel className={`bg-panel grid grid-cols-1 ${c.bookDetail ? 'xl:grid-cols-[minmax(0,1fr)_380px]' : ''}`}>
                <SavingsPortfolioWorkspace rows={c.portfolioRows} customers={c.deposit.customers} period={c.portfolio.period}
                  today={c.today} selectedId={c.bookDetail?.book.Id ?? null} onSelect={c.selectBook} />
                {c.bookDetail && !c.loading && (
                  <div className="border-t xl:border-t-0 xl:border-l border-line">
                    <SavingsBookDetail
                      row={c.bookDetail}
                      onGoToLoan={c.goToLoan}
                      onEdit={() => c.bookDetail && c.bookForm.openEdit(c.bookDetail.book)}
                      onNewLoan={c.pledgeCustomer ? () => c.bookDetail && c.loanForm.openNew(c.bookDetail.book.Id) : undefined}
                    />
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          {!c.depositOnly && <TabsContent value="loans">
            <CustomerProductPicker directory={c.directory} label="KH tiền gửi" customer={c.pledgeCustomer}
              onSelect={c.setSelectedCustomerId} />
            {c.selectedCustomerId === null || c.assignedOnly ? null : c.error ? (
              <div data-workspace-panel className="bg-panel p-4">
                <ErrorState title="Không tải được khoản vay cầm cố" message={<span role="alert">{c.error}</span>} onRetry={() => void c.reload()} />
              </div>
            ) : c.loading && c.loanRows.length === 0 ? <LoadingState /> : <>
            <SavingsPledgeKpis items={loanKpis} />
            {c.loanRows.length === 0 ? (
              <div data-workspace-panel className="bg-panel text-center py-10 text-xs text-ink-muted space-y-2">
                <p>Khách hàng chưa có khoản vay cầm cố nào.</p>
                <Button variant="secondary" size="sm" onClick={() => c.loanForm.openNew()}>Tạo khoản vay cầm cố</Button>
              </div>
            ) : (
              <div data-workspace-panel className="bg-panel grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_380px]">
                <PledgeLoanTable rows={c.loanRows} selectedId={c.loanDetail?.loan.Id ?? null} onSelect={c.selectLoan} />
                {c.loanDetail && (
                  <div className="border-t xl:border-t-0 xl:border-l border-line">
                    <PledgeLoanDetail
                      row={c.loanDetail}
                      onGoToBook={c.goToBook}
                      onRepay={() => c.loanDetail && c.repayDialog.openFor(c.loanDetail.loan.Id)}
                      onEdit={() => c.loanDetail && c.loanForm.openEdit(c.loanDetail.loan)}
                    />
                  </div>
                )}
              </div>
            )}
            </>}
          </TabsContent>}
        </Tabs>

      {c.bookForm.open && <SavingsBookForm key={c.bookForm.formKey} form={c.bookForm} />}
      {c.loanForm.open && <PledgeLoanForm key={c.loanForm.formKey} form={c.loanForm} bookRows={c.bookRows} bundle={c.bundle} />}
      <RepaymentDialog dialog={c.repayDialog} bundle={c.bundle} today={c.today} />
    </div>
  );
}
