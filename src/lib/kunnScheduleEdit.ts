import type { LoanContract, RepaymentSchedule } from '../types';
import { kunnScheduleInputs } from './kunnForm';
import { buildDueDateSequence, parseDateParts, recalculateSchedules, repriceUnpaidScheduleInterest, resolveMonthlyPrincipal, schedulePaymentStatus } from './loanMath';
import { hasPaymentRecord, type NewScheduleRow } from './scheduleSync';

function updatePrincipalDue(row: RepaymentSchedule, principal: number): RepaymentSchedule {
  if (row.PrincipalAmount === principal) return row;

  const settledByFlag = row.IsPaid && !(row.ActualPaidPrincipal || row.ActualPaidInterest);
  const amounts = settledByFlag ? schedulePaymentStatus(row) : null;
  return {
    ...row,
    ...(amounts ? {
      ActualPaidPrincipal: Math.max(0, amounts.collectedPrincipal - (row.PrepaidPrincipalAmount ?? 0)),
      ActualPaidInterest: amounts.collectedInterest,
    } : {}),
    PrincipalAmount: principal,
    TotalAmount: principal + (row.InterestAmount ?? 0) + (row.OverdueInterestAmount ?? 0),
  };
}

export function reschedulePrincipalPlanAfterCollection(
  schedules: RepaymentSchedule[],
  previousContract: LoanContract,
  nextContract: LoanContract,
): RepaymentSchedule[] | null {
  const { firstPrincipal: previousStart, monthlyPrincipal: previousMonthly, grace: previousGrace, ...previousPlan } = kunnScheduleInputs(previousContract);
  const { firstPrincipal: nextStart, monthlyPrincipal: nextMonthly, grace: nextGrace, ...nextPlan } = kunnScheduleInputs(nextContract);
  const monthlyChanged = previousMonthly !== nextMonthly;
  const graceChanged = (previousContract.PrincipalGracePeriodMonths ?? 0) !== (nextContract.PrincipalGracePeriodMonths ?? 0);
  if (graceChanged && (!previousStart || !nextStart || (previousStart === nextStart && !monthlyChanged))) return null;
  if ((!previousStart && !nextStart && !monthlyChanged) ||
      nextPlan.bullet || !schedules.some(hasPaymentRecord) ||
      JSON.stringify(previousPlan) !== JSON.stringify(nextPlan)) return null;

  const nextIndex = nextStart ? schedules.findIndex(row => row.DueDate === nextStart) : nextGrace;
  if (nextIndex < 0) throw new Error('Ngày bắt đầu trả gốc phải trùng ngày đến hạn của một kỳ đang lưu.');
  const lastIndex = schedules.length - 1;
  const recalculated = monthlyChanged ? recalculateSchedules(schedules, nextContract) : null;
  const monthly = resolveMonthlyPrincipal({ ...nextContract, PrincipalGracePeriodMonths: nextIndex }, schedules.length);
  let deferred = 0;
  const updated = schedules.map((row, index) => {
    if (index === lastIndex) return row;
    const prepaid = row.PrepaidPrincipalAmount ?? 0;
    const wasInterestOnly = previousStart ? row.DueDate < previousStart : index < previousGrace;
    const principal = recalculated?.[index].PrincipalAmount ?? (index < nextIndex ? prepaid :
      wasInterestOnly && previousStart !== nextStart ? Math.max(prepaid, monthly) : row.PrincipalAmount);
    deferred += row.PrincipalAmount - principal;
    return updatePrincipalDue(row, principal);
  });

  if (deferred) {
    const last = schedules[lastIndex];
    const principal = last.PrincipalAmount + deferred;
    if (lastIndex < nextIndex || (!monthlyChanged && hasPaymentRecord(last)) || principal < 0) {
      throw new Error('Không thể phân bổ lại gốc vào kỳ cuối. Kiểm tra lịch và số tiền đã thu.');
    }
    updated[lastIndex] = updatePrincipalDue(last, principal);
  }
  return monthlyChanged || previousStart !== nextStart || updated.some((row, index) => row !== schedules[index]) ? updated : null;
}

export function checkCollectedPeriodsForPrincipalStart(
  existing: RepaymentSchedule[],
  generated: NewScheduleRow[],
) {
  const byPeriod = new Map(generated.map(row => [row.PeriodNumber, row]));
  const affected = existing.filter(row => {
    if (!hasPaymentRecord(row)) return false;
    const next = byPeriod.get(row.PeriodNumber);
    return !next || next.DueDate !== row.DueDate || next.PrincipalAmount !== row.PrincipalAmount;
  });
  if (affected.length) {
    throw new Error(`Lịch mới thay đổi kỳ ${affected.map(row => row.PeriodNumber).join(', ')} đã ghi nhận thu. Đối chiếu chứng từ thu trước khi đổi lịch.`);
  }
}

export function redateKunnScheduleAfterCollection(
  schedules: RepaymentSchedule[],
  previousContract: LoanContract,
  nextContract: LoanContract,
): RepaymentSchedule[] | null {
  const { firstPayment: previousStart, ...previousPlan } = kunnScheduleInputs(previousContract);
  const { firstPayment: nextStart, ...nextPlan } = kunnScheduleInputs(nextContract);
  const lastRecorded = schedules.reduce((last, row, index) => hasPaymentRecord(row) ? index : last, -1);
  if (previousStart === nextStart || lastRecorded < 0 ||
      JSON.stringify(previousPlan) !== JSON.stringify(nextPlan)) return null;

  const anchor = parseDateParts(nextStart);
  if (!anchor) throw new Error('Ngày bắt đầu trả nợ không hợp lệ.');

  const redated = schedules.map((row, index) => {
    if (index <= lastRecorded || index === schedules.length - 1) return row;
    if (!parseDateParts(row.DueDate)) throw new Error(`Ngày đến hạn kỳ ${row.PeriodNumber} không hợp lệ.`);
    const [dueDate] = buildDueDateSequence(`${row.DueDate.slice(0, 8)}${anchor.d}`, 1);
    return row.DueDate === dueDate ? row : { ...row, DueDate: dueDate };
  });

  for (let index = lastRecorded + 1; index < redated.length; index++) {
    if (redated[index].DueDate <= redated[index - 1].DueDate) {
      throw new Error(`Ngày đến hạn kỳ ${redated[index].PeriodNumber} phải sau ngày đến hạn kỳ trước.`);
    }
  }

  const previous = repriceUnpaidScheduleInterest(schedules, previousContract);
  return repriceUnpaidScheduleInterest(redated, nextContract).map((row, index) =>
    index <= lastRecorded || row.InterestAmount === previous[index].InterestAmount ? redated[index] : row);
}
