import type { DebtReportRow } from '../../types/debtReport';

const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isGroup = (v: unknown) => v === null || (Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 5);

function isDebtReportRow(r: unknown): r is DebtReportRow {
  if (!r || typeof r !== 'object') return false;
  const o = r as Record<string, unknown>;
  return isStr(o.customerCode) && isStr(o.customerName) && isGroup(o.selfGroup) && isGroup(o.cicGroup)
    && isNum(o.totalDebt) && isNum(o.provisionThisMonth) && isNum(o.provisionLastMonth) && isNum(o.provisionDelta)
    && isStr(o.higherGroupLender) && (o.period === null || isStr(o.period));
}

/** Kiểm tra dữ liệu đọc từ CSDL đúng khuôn trước khi hiển thị; sai thì báo lỗi kèm kỳ. */
export function assertDebtReportRows(data: unknown, period: string): DebtReportRow[] {
  if (!Array.isArray(data) || !data.every(isDebtReportRow)) {
    throw new Error(`Dữ liệu báo cáo nợ kỳ ${period} đã lưu không đúng định dạng.`);
  }
  return data;
}
