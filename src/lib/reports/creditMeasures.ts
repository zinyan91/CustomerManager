import type { DebtReportRow } from '../../types/debtReport';
import type { DisbursementRow } from '../../types/disbursementReport';
import type { LoanTrackingRow } from '../../types/loanTracking';
import { debtReportTotals, effectiveGroup } from '../debtReport/transitions';
import { disbursementTotals } from '../disbursementReport/summary';
import type { Measure } from './compareMeasures';

const metric = (name: string, value: number | null, unit = 'đơn vị tiền của tệp'): Measure => ({ name, unit, value });

export function debtMeasures(rows: DebtReportRow[]) {
  if (!rows.length) return [];
  const total = debtReportTotals(rows);
  const groups = [1,2,3,4,5].map(group => rows.reduce((sum,row) => sum + (effectiveGroup(row) === group ? row.totalDebt : 0), 0));
  const bad = groups[2] + groups[3] + groups[4];
  return [
    metric('Tổng dư nợ', total.totalDebt),
    ...groups.map((amount,i) => metric('Dư nợ nhóm ' + (i+1), amount)),
    metric('Nợ xấu nhóm 3–5', bad),
    metric('Tỷ lệ nợ xấu', total.totalDebt > 0 ? bad / total.totalDebt * 100 : null, '%'),
    metric('Dự phòng phải trích', total.provisionThisMonth),
    metric('Dự phòng bổ sung hoặc hoàn nhập', total.provisionDelta),
  ];
}

export function flowMeasures(rows: DisbursementRow[]) {
  if (!rows.length) return [];
  const t = disbursementTotals(rows);
  return [metric('Dư nợ đầu kỳ', t.openingBalance), metric('Giải ngân', t.disbursed),
    metric('Thu nợ gốc', t.collected), metric('Tăng ròng dư nợ', t.disbursed - t.collected),
    metric('Dư nợ cuối kỳ', t.closingBalance), metric('Tất toán', t.settledLoans, 'khoản')];
}

export function loanMeasures(rows: LoanTrackingRow[]) {
  if (!rows.length) return [];
  let balance = 0, weight = 0, interest = 0, missing = 0;
  for (const row of rows) {
    if (row.convertedBalance === null) { missing++; continue; }
    balance += row.convertedBalance;
    if (row.rate !== null && row.convertedBalance > 0) {
      weight += row.convertedBalance;
      interest += row.convertedBalance * row.rate;
    }
  }
  return [metric('Số khoản vay', rows.length, 'khoản'), metric('Dư nợ quy đổi', missing ? null : balance),
    metric('Thiếu số dư quy đổi', missing, 'khoản'), metric('Dư nợ dùng tính lãi suất', weight),
    metric('Lãi suất bình quân gia quyền theo dư nợ quy đổi dương có lãi suất', weight ? interest / weight : null, '%')];
}
