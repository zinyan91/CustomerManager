import type { DisbursementRow } from '../../types/disbursementReport';

const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isDate = (v: unknown) => v === null || isStr(v);

function isRow(r: unknown): r is DisbursementRow {
  if (!r || typeof r !== 'object') return false;
  const o = r as Record<string, unknown>;
  return isStr(o.customerCode) && isStr(o.customerName) && isNum(o.openingBalance) && isNum(o.disbursed)
    && isNum(o.collected) && isNum(o.closingBalance) && isDate(o.openDate) && isDate(o.dueDate) && isNum(o.limit)
    && isStr(o.loanType) && isStr(o.officerCode);
}

/** Kiểm tra dữ liệu đọc từ CSDL đúng khuôn trước khi hiển thị; sai thì báo lỗi kèm kỳ. */
export function assertDisbursementRows(data: unknown, period: string): DisbursementRow[] {
  if (!Array.isArray(data) || !data.every(isRow)) {
    throw new Error(`Dữ liệu thu nợ giải ngân kỳ ${period} đã lưu không đúng định dạng.`);
  }
  return data;
}
