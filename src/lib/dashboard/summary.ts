import { PLEDGE_LOAN_METHOD, summarizePledgePortfolio } from '../pledgePortfolio';
import { UPCOMING_DAYS, type DuePeriodRow } from '../duePeriod';
import { totalCardGrantedLimit } from '../cardContract';
import { toIsoDate, daysUntil, getMasterHdtdNumber } from '../utils';
import { collateralValue } from '../collateralMath';
import { buildCollateralUsage } from '../collateralUsage';
import { kunnPrincipal, outstandingOf, debtGroupFromOverdueDays } from '../loanMath';
import { isKunnOfClosedHdtd, summarizeCreditContracts, totalsOfCreditContracts } from '../creditContract';
import type { Customer, Collateral, LoanContract, CardContract, CreditContract, PledgeBundle } from '../../types';

interface DashboardInput {
  customers: Customer[];
  contracts: LoanContract[];
  collaterals: Collateral[];
  cardContracts: CardContract[];
  creditContracts: CreditContract[];
  paidPrincipalMap: Record<number, number>;
  pledge: PledgeBundle;
  duePeriods: DuePeriodRow[];
  today: string;
}

export function dashboardSummary({ customers, contracts, collaterals, cardContracts, creditContracts,
  paidPrincipalMap, pledge, duePeriods, today }: DashboardInput) {
  const periodsByContract = new Map<number, DuePeriodRow[]>();
  duePeriods.forEach(p => {
    const at = periodsByContract.get(p.ContractId);
    if (at) at.push(p);
    else periodsByContract.set(p.ContractId, [p]);
  });

  const debtGroupByContract = new Map<number, number>();
  for (const c of contracts) {
    if (c.IsSettled || isKunnOfClosedHdtd(c, creditContracts)) continue;
    let maxOverdue = 0;
    for (const p of periodsByContract.get(c.Id) || []) {
      if (p.IsPaid) continue;
      const iso = toIsoDate(p.DueDate);
      if (!iso) continue;
      const dl = daysUntil(iso, today);
      if (dl !== null && dl < 0 && -dl > maxOverdue) maxOverdue = -dl;
    }
    debtGroupByContract.set(c.Id, Math.max(c.DebtGroup ?? 1, debtGroupFromOverdueDays(maxOverdue)));
  }
  const duNoCua = (c: LoanContract) => outstandingOf(c, paidPrincipalMap[c.Id]);
  const unSettled = contracts.filter(c => !c.IsSettled && !isKunnOfClosedHdtd(c, creditContracts));
  const activeLoans = unSettled.filter(c => duNoCua(c) > 0);

  const tongHopDong = totalsOfCreditContracts(
    summarizeCreditContracts(creditContracts, contracts, {
      getOutstanding: duNoCua,
      today: today,
    })
  );
  const ccIds = new Set(creditContracts.map(cc => cc.Id));
  const ccCustomerHdtdSet = new Set(
    creditContracts.map(cc => `${cc.CustomerId}:${(cc.HdtdNumber || '').trim().toLowerCase()}`)
  );
  const orphanLoans = activeLoans.filter(c => {
    if (c.CreditContractId !== null && c.CreditContractId !== undefined && ccIds.has(c.CreditContractId)) {
      return false;
    }
    const key = `${c.CustomerId}:${getMasterHdtdNumber(c).trim().toLowerCase()}`;
    return !ccCustomerHdtdSet.has(key);
  });
  const orphanGranted = orphanLoans.reduce(
    (sum, c) => sum + (c.CreditLimitAmount || c.ContractAmount || kunnPrincipal(c)),
    0
  );

  const camCo = summarizePledgePortfolio(pledge, today);
  const debt = activeLoans.reduce((sum, c) => sum + duNoCua(c), 0) + camCo.outstanding;
  const limit = tongHopDong.granted + orphanGranted + camCo.granted;
  const usageOf = buildCollateralUsage({
    loans: contracts,
    creditContracts,
    mortgages: [],
    today: today,
  });
  const activeCollaterals = collaterals.filter(c => usageOf(c.Id) !== 'released');
  const colVal = activeCollaterals.reduce((acc, c) => acc + collateralValue(c), 0) + camCo.collateralValue;
  const ltv = colVal > 0 ? (debt / colVal) * 100 : 0;

  const validCards = cardContracts.filter(c => !c.IsClosed);
  const cardLimit = totalCardGrantedLimit(cardContracts);

  const knownMethods = [
    'Hạn mức tín dụng',
    'Cho vay từng lần',
    'Cầm cố sổ tiết kiệm',
    'Hạn mức tín dụng từng lần'
  ];
  const methodStats = knownMethods.map(method => {
    const matched = activeLoans.filter(c => (c.LoanMethod || 'Cho vay từng lần') === method);
    const amount = matched.reduce((sum, c) => sum + duNoCua(c), 0);
    const pledgeExtra = method === PLEDGE_LOAN_METHOD ? camCo : { count: 0, outstanding: 0 };
    return { method, count: matched.length + pledgeExtra.count, amount: amount + pledgeExtra.outstanding, isGrantedLimit: false };
  });
  const otherMethodLoans = activeLoans.filter(c => !knownMethods.includes(c.LoanMethod || 'Cho vay từng lần'));
  if (otherMethodLoans.length > 0) {
    methodStats.push({
      method: 'Phương thức khác',
      count: otherMethodLoans.length,
      amount: otherMethodLoans.reduce((sum, c) => sum + duNoCua(c), 0),
      isGrantedLimit: false,
    });
  }

  methodStats.push({
    method: 'Hạn mức thẻ tín dụng',
    count: validCards.length,
    amount: cardLimit,
    isGrantedLimit: true,
  });

  const groupStats = [1, 2, 3, 4, 5].map(group => {
    const matched = activeLoans.filter(c => (debtGroupByContract.get(c.Id) ?? (c.DebtGroup ?? 1)) === group);
    const amount = matched.reduce((sum, c) => sum + duNoCua(c), 0);
    const pledgeGroup = camCo.byDebtGroup[group as 1 | 2 | 3 | 4 | 5];
    return { group, count: matched.length + pledgeGroup.count, amount: amount + pledgeGroup.amount };
  });

  return {
    chuaTatToan: unSettled,
    totalCustomersCount: customers.length,
    customersWithDebtCount: new Set([
      ...activeLoans.map(c => c.CustomerId),
      ...camCo.customerIds,
    ]).size,
    totalDebt: debt,
    totalLimit: limit,
    totalCollateralVal: colVal,
    collateralsCount: activeCollaterals.length + camCo.collateralCount,
    weightedLtv: ltv,
    theConHieuLuc: validCards,
    hanMucTheDaCap: cardLimit,
    loanMethodStats: methodStats,
    debtGroupStats: groupStats,
  };
}

export interface DashboardHotspots {
  overdueDueCount: number;
  overdueKunnExtraCount: number;
  urgentOverdueCount: number;
  urgentOverdueAmount: number;
  upcomingDueCount: number;
  upcomingKunnExtraCount: number;
  upcomingCount: number;
  upcomingAmount: number;
  expiringCollateralCount: number;
  expiringCollateralVal: number;
}

export function computeDashboardHotspots(input: {
  dueInMonthList: ReadonlyArray<{ contract: LoanContract; state: { daysLeft?: number | null; period?: { TotalAmount?: number | null } | null } }>;
  dueKunnList: ReadonlyArray<{ contract: LoanContract; daysLeft?: number | null }>;
  dueCollateralList: ReadonlyArray<{ collateral: Collateral; daysLeft?: number | null }>;
  paidPrincipalMap: Record<number, number>;
}): DashboardHotspots {
  const { dueInMonthList, dueKunnList, dueCollateralList, paidPrincipalMap } = input;
  const duNo = (c: LoanContract) => outstandingOf(c, paidPrincipalMap[c.Id]);

  const overdueDue = dueInMonthList.filter(item => (item.state.daysLeft ?? 0) < 0);
  const overdueDueContractIds = new Set(overdueDue.map(item => item.contract.Id));
  const overdueKunnExtra = dueKunnList.filter(
    item => (item.daysLeft ?? 0) < 0 && !overdueDueContractIds.has(item.contract.Id)
  );
  const urgentOverdueAmount =
    overdueDue.reduce((s, i) => s + (i.state.period?.TotalAmount ?? 0), 0) +
    overdueKunnExtra.reduce((s, i) => s + duNo(i.contract), 0);

  const upcomingDue = dueInMonthList.filter(
    item => (item.state.daysLeft ?? 0) >= 0 && (item.state.daysLeft ?? 0) <= UPCOMING_DAYS
  );
  const upcomingDueContractIds = new Set(upcomingDue.map(item => item.contract.Id));
  const upcomingKunnExtra = dueKunnList.filter(
    item => (item.daysLeft ?? 0) >= 0 && (item.daysLeft ?? 0) <= UPCOMING_DAYS && !upcomingDueContractIds.has(item.contract.Id)
  );
  const upcomingAmount =
    upcomingDue.reduce((s, i) => s + (i.state.period?.TotalAmount ?? 0), 0) +
    upcomingKunnExtra.reduce((s, i) => s + duNo(i.contract), 0);

  const expiringCollaterals = dueCollateralList.filter(item => (item.daysLeft ?? 0) <= 30);
  const expiringCollateralVal = expiringCollaterals.reduce((s, i) => s + collateralValue(i.collateral), 0);

  return {
    overdueDueCount: overdueDue.length,
    overdueKunnExtraCount: overdueKunnExtra.length,
    urgentOverdueCount: overdueDue.length + overdueKunnExtra.length,
    urgentOverdueAmount,
    upcomingDueCount: upcomingDue.length,
    upcomingKunnExtraCount: upcomingKunnExtra.length,
    upcomingCount: upcomingDue.length + upcomingKunnExtra.length,
    upcomingAmount,
    expiringCollateralCount: expiringCollaterals.length,
    expiringCollateralVal,
  };
}
