import type { CreditContract, LoanContract, RepaymentSchedule } from '../types';
import { findKunnCreditContract, loanMethodOfKunn } from './creditContract';
import { generateKunnSchedule, inheritMissingKunnTenor, kunnScheduleInputs } from './kunnForm';
import { checkCollectedPeriodsForPrincipalStart, redateKunnScheduleAfterCollection, repriceUnpaidInterestAfterPrincipalEdit, reschedulePrincipalPlanAfterCollection } from './kunnScheduleEdit';
import { getAutoDebtGroupInfo, repriceUnpaidScheduleInterest } from './loanMath';
import { buildContractRateTimeline } from './rateResolution';
import { hasPaymentRecord, reconcileScheduleRows, scheduleRowsForContract, type UpsertScheduleRow } from './scheduleSync';

export interface KunnSavePlan {
  contract: Partial<LoanContract>;
  previous: LoanContract | null;
  before: RepaymentSchedule[];
  changes: UpsertScheduleRow[];
  remove: number[];
}

function preservedDebtGroup(autoDebt: number, ...candidates: Array<number | null | undefined>): number {
  let highest = Math.max(1, autoDebt);
  for (const candidate of candidates) {
    if (candidate !== undefined && candidate !== null && Number.isFinite(candidate)) {
      highest = Math.max(highest, candidate);
    }
  }
  return highest;
}

function assertPrincipalSumMatchesLoan(
  rows: ReadonlyArray<Pick<RepaymentSchedule, 'PrincipalAmount'>>,
  loanAmount: number | null | undefined,
): void {
  if (!rows.length || rows.reduce((total, r) => total + r.PrincipalAmount, 0) !== (loanAmount ?? 0)) {
    throw new Error('Tổng gốc các kỳ không khớp số tiền giải ngân.');
  }
}

export function planKunnSave(payload: Partial<LoanContract>, previous: LoanContract | null,
  before: RepaymentSchedule[], parents: CreditContract[], principalLocked: boolean, today: string): KunnSavePlan {
  const contract = { ...payload, Id: previous?.Id };
  const draft = { ...previous, ...contract, Id: previous?.Id ?? 0 } as LoanContract;
  const plan: KunnSavePlan = { contract, previous, before, changes: [], remove: [] };
  const explicit = !!(draft.PrincipalRepaymentStartDate || previous?.PrincipalRepaymentStartDate);
  const collected = before.some(hasPaymentRecord);

  if (previous) {
    const adjusted = reschedulePrincipalPlanAfterCollection(before, previous, draft);
    const redated = adjusted
      ? repriceUnpaidInterestAfterPrincipalEdit(before, adjusted, previous, draft, today)
      : !explicit ? redateKunnScheduleAfterCollection(before, previous, draft) : null;
    if (redated) {
      const changes = redated.filter((row, index) => row !== before[index]);
      if (changes.length > 0) assertPrincipalSumMatchesLoan(redated, draft.LoanAmount);
      contract.DebtGroup = preservedDebtGroup(
        getAutoDebtGroupInfo(redated, today).debtGroup,
        previous.DebtGroup,
        contract.DebtGroup,
      );
      plan.changes = changes;
      return plan;
    }

    const inputs = JSON.stringify(kunnScheduleInputs(draft));
    if (collected && JSON.stringify(kunnScheduleInputs(previous)) !== inputs) {
      checkCollectedPeriodsForPrincipalStart(before, scheduleRowsForContract(generateKunnSchedule(draft), draft.Id));
    }
    const original = inheritMissingKunnTenor({ ...previous, LoanMethod: loanMethodOfKunn(previous, parents) },
      findKunnCreditContract(previous, parents));
    if ((before.length || principalLocked) && JSON.stringify(kunnScheduleInputs(original)) === inputs) {
      if (previous.InterestRate !== draft.InterestRate ||
          JSON.stringify(buildContractRateTimeline(previous)) !== JSON.stringify(buildContractRateTimeline(draft))) {
        const old = repriceUnpaidScheduleInterest(before, previous);
        plan.changes = repriceUnpaidScheduleInterest(before, draft)
          .filter((row, i) => row !== before[i] && row.InterestAmount !== old[i].InterestAmount);
      }
      return plan;
    }
  }

  return regenerateKunnRows(plan, draft, today);
}

export function regenerateKunnRows(plan: KunnSavePlan, draft: LoanContract, today: string) {
  const { previous, contract, before } = plan;
  const explicit = !!(draft.PrincipalRepaymentStartDate || previous?.PrincipalRepaymentStartDate);
  const collected = before.some(hasPaymentRecord);
  const generated = scheduleRowsForContract(generateKunnSchedule(draft), draft.Id);
  const diff = reconcileScheduleRows(before, generated, explicit || collected);
  if (diff.ambiguousPeriods.length) {
    throw new Error(`Lịch trả nợ đang có kỳ trùng nhau (kỳ ${diff.ambiguousPeriods.join(', ')}). Dọn các kỳ trùng trước khi lưu, hệ thống không tự chọn bản nào là đúng.`);
  }
  if (diff.blockedPaidPeriods.length) {
    throw new Error(`Rút ngắn kỳ hạn sẽ bỏ kỳ ${diff.blockedPaidPeriods.join(', ')} vốn đã ghi nhận thu tiền. Xử lý các kỳ đó trước, hệ thống không tự xoá lịch sử thu.`);
  }
  const replaced = new Set([...diff.toDeleteIds, ...diff.toUpsert.map(r => r.Id)]);
  const finalRows = [...before.filter(r => !replaced.has(r.Id)), ...diff.toUpsert.map(r => ({ ...r, Id: r.Id ?? 0 }))];
  assertPrincipalSumMatchesLoan(finalRows, draft.LoanAmount);
  contract.DebtGroup = preservedDebtGroup(
    getAutoDebtGroupInfo(finalRows, today).debtGroup,
    previous?.DebtGroup,
    contract.DebtGroup,
    draft.DebtGroup,
  );
  return { ...plan, changes: diff.toUpsert, remove: diff.toDeleteIds };
}
