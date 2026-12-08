import type { LoanContract, RepaymentSchedule } from '../types';
import { kunnScheduleInputs } from './kunnForm';
import { buildDueDateSequence, parseDateParts, repriceUnpaidScheduleInterest } from './loanMath';
import { hasPaymentRecord, type NewScheduleRow } from './scheduleSync';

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
