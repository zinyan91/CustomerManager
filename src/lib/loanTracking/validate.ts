import type { LoanTrackingRow } from '../../types/loanTracking';

const isStr = (v: unknown): v is string => typeof v === 'string';
const isOptStr = (v: unknown) => v === undefined || isStr(v);
const isNullableStr = (v: unknown) => v === null || isStr(v);
const isOptNullableStr = (v: unknown) => v === undefined || isNullableStr(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isNullableNum = (v: unknown) => v === null || isNum(v);
const isOptNullableNum = (v: unknown) => v === undefined || isNullableNum(v);

function isOptKunn(v: unknown): boolean {
  if (v === undefined) return true;
  if (!v || typeof v !== 'object') return false;
  const k = v as Record<string, unknown>;
  return isNum(k.id) && isNum(k.customerId) && isStr(k.number);
}

function isLoanTrackingRow(r: unknown): r is LoanTrackingRow {
  if (!r || typeof r !== 'object') return false;
  const o = r as Record<string, unknown>;
  return isStr(o.unitCode) && isStr(o.customerCode) && isStr(o.customerName) && isStr(o.account)
    && isNullableNum(o.rate) && isNullableNum(o.balance) && isNullableNum(o.convertedBalance)
    && isNullableStr(o.maturity) && isNullableStr(o.nextRateDate) && isNullableStr(o.nextDueDate)
    && isOptStr(o.sourceOfficerCode) && isOptNullableStr(o.paidDate)
    && isOptNullableNum(o.overdueInterest) && isOptNullableNum(o.nextPrincipal) && isOptNullableNum(o.nextInterest)
    && isOptStr(o.cutoff) && isOptKunn(o.kunn);
}

export function assertLoanTrackingRows(data: unknown, period: string): LoanTrackingRow[] {
  if (!Array.isArray(data) || !data.every(isLoanTrackingRow)) {
    throw new Error(`Dữ liệu theo dõi khoản vay kỳ ${period} đã lưu không đúng định dạng.`);
  }
  return data;
}
