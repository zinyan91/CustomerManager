import { fetchLoanTrackingPeriods, fetchLoanTrackingRows } from '../../api/loanTrackingApi';
import { monthlyPaymentReply } from '../../loanTracking/monthlyPayment';
import { todayIso } from '../../utils';

export async function lookupMonthlyPayment(question: string) {
  const [latest] = await fetchLoanTrackingPeriods();
  if (!latest) return 'Chưa có báo cáo khoản vay để đối chiếu thanh toán.';
  return monthlyPaymentReply(question, await fetchLoanTrackingRows(latest.period), todayIso());
}
