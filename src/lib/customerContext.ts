import type { CreditContract, LoanContract, PledgeBundle, RepaymentSchedule } from '../types';
import { isKunnOfClosedHdtd, summarizeCreditContracts, totalsOfCreditContracts } from './creditContract';
import { getAutoDebtGroupInfo, outstandingOf } from './loanMath';
import { overdueDays, pledgeLoanDebtGroup } from './pledgeLoan';
import { summarizePledgePortfolio } from './pledgePortfolio';

export interface CustomerContextSummary {
  granted: number;
  outstanding: number;
  available: number;
  debtGroup: number;
  maxOverdueDays: number;
  activeKunnCount: number;
}

export interface BuildCustomerContextInput {
  creditContracts: CreditContract[];
  kunns: LoanContract[];
  paidPrincipal: Record<number, number>;
  overdueSchedules: RepaymentSchedule[];
  today: string;
  pledge?: PledgeBundle;
}

export function buildCustomerContext(
  { creditContracts, kunns, paidPrincipal, overdueSchedules, today, pledge }: BuildCustomerContextInput
): CustomerContextSummary {
  const summaries = summarizeCreditContracts(creditContracts, kunns, {
    getOutstanding: (k) => outstandingOf(k, paidPrincipal[k.Id] ?? null),
    today,
  });

  const { granted, outstanding, available } = totalsOfCreditContracts(summaries);
  const activeKunnCount = summaries.reduce((s, x) => s + x.activeKunnCount, 0);

  const activeKunns = kunns.filter(
    k => !k.IsSettled && !isKunnOfClosedHdtd(k, creditContracts)
  );
  const activeKunnIds = new Set(activeKunns.map(k => k.Id));
  const activeOverdueSchedules = overdueSchedules.filter(s =>
    activeKunnIds.has(s.ContractId)
  );

  const storedDebtGroup = activeKunns.reduce(
    (max, k) => Math.max(max, k.DebtGroup ?? 1),
    1
  );

  const { debtGroup, maxOverdueDays } = (outstanding <= 0 || activeKunnCount === 0)
    ? { debtGroup: 1, maxOverdueDays: 0 }
    : (() => {
        const auto = getAutoDebtGroupInfo(activeOverdueSchedules, today);
        return {
          debtGroup: Math.max(storedDebtGroup, auto.debtGroup),
          maxOverdueDays: auto.maxOverdueDays,
        };
      })();

  if (!pledge) return { granted, outstanding, available, debtGroup, maxOverdueDays, activeKunnCount };

  const camCo = summarizePledgePortfolio(pledge, today);
  const openPledge = pledge.loans.filter((l) => !l.IsClosed);
  return {
    granted: granted + camCo.granted,
    outstanding: outstanding + camCo.outstanding,
    available,
    debtGroup: Math.max(debtGroup, ...openPledge.map((l) => pledgeLoanDebtGroup(l, pledge.repayments, today))),
    maxOverdueDays: Math.max(maxOverdueDays, ...openPledge.map((l) => overdueDays(l, pledge.repayments, today))),
    activeKunnCount: activeKunnCount + camCo.count,
  };
}
