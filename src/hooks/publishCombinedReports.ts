import type { useAiKqkdImport } from './useAiKqkdImport';
import type { useAiLoanTrackingImport } from './useAiLoanTrackingImport';
import type { DisbursementReport } from '../types/disbursementReport';
import { disbursementTotals } from '../lib/disbursementReport/summary';
import type { LoanTrackingImport } from '../types/loanTracking';
import { reportErrorMessage } from '../lib/reports/errorMessage';
import { loansByDateBucket } from '../lib/loanTracking/management';
import { importDateLabel } from '../lib/businessResult/importFiles';
import { todayIso } from '../lib/utils';

export async function publishCombinedReports(
  loans: LoanTrackingImport | null, file: File,
  business: ReturnType<typeof useAiKqkdImport>['prepare'],
  tracking: ReturnType<typeof useAiLoanTrackingImport>['prepare'],
  transactions: DisbursementReport[] = [],
  active = () => true,
) {
  const failure = (cause: unknown) => ({ error: reportErrorMessage(cause) });
  const kqkd = await business([file], transactions, true).catch(failure);
  const cutoff = kqkd && 'periods' in kqkd ? kqkd.periods?.[0]?.day : undefined;
  const loan = loans && kqkd && active() ? await tracking(loans, true, cutoff).catch(failure) : undefined;
  const totals = transactions[0] && disbursementTotals(transactions[0].rows);
  const total = loans ? loans.rows.reduce((sum, row) => sum + (row.convertedBalance ?? 0), 0) : totals.closingBalance;
  const status = (result: { error?: string } | undefined) =>
    result?.error ? 'Chưa lưu. ' + result.error : 'Chưa lưu.';
  const businessResult = kqkd && 'periods' in kqkd && kqkd.periods
    ? 'Đã cập nhật ngày ' + kqkd.periods.map(p => importDateLabel(p.day)).join(', ') + '.'
    : status(kqkd);
  const lines = ['**Kết quả kinh doanh** — ' + businessResult + ' Dư nợ trong tệp là ' + total.toLocaleString('vi-VN') + ' đồng.'];
  if (totals) {
    const saved = kqkd && 'transactions' in kqkd && kqkd.transactions?.length;
    lines.push('**Thu nợ và giải ngân** — ' + (saved ? 'Đã cập nhật.' : 'Chưa lưu.') +
      ' Thu nợ ' + totals.collected.toLocaleString('vi-VN') + ' đồng, giải ngân ' + totals.disbursed.toLocaleString('vi-VN') + ' đồng.');
  }
  if (!loans) return lines.join('\n\n');
  const groups = loansByDateBucket(loans.rows, todayIso());
  const loanResult = loan && 'period' in loan && loan.period ? 'Đã cập nhật.' : status(loan);
  return [
    ...lines,
    '**Theo dõi khoản vay và lãi suất** — ' + loanResult + ' Tệp có ' + loans.rows.length.toLocaleString('vi-VN') + ' khoản vay.',
    '16–30 ngày · ' + groups.thirty.length + ' khoản  \n6–15 ngày · ' + groups.fifteen.length +
      ' khoản  \n1–5 ngày · ' + groups.five.length + ' khoản  \nĐến hạn hoặc quá hạn · ' + groups.due.length + ' khoản',
  ].join('\n\n');
}
