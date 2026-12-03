import type { DebtReport } from '../../types/debtReport';
import type { DisbursementReport, DisbursementRow } from '../../types/disbursementReport';
import { debtGroupShares, type DebtGroupShares } from '../debtReport/groupShares';
import { disbursementTotals, fillMissingOfficers, type DisbursementTotals } from '../disbursementReport/summary';

/** Kỳ mới nhất và kỳ ngay trước (theo ngày kỳ báo cáo yyyy-mm-dd). */
function latestTwo<T extends { period: string }>(list: readonly T[]): [T | null, T | null] {
  const sorted = [...list].sort((a, b) => a.period.localeCompare(b.period));
  const n = sorted.length;
  return [sorted[n - 1] ?? null, sorted[n - 2] ?? null];
}

export interface DebtHighlight {
  period: string;
  shares: DebtGroupShares;
}

/** Tỷ lệ nhóm 1–5 của báo cáo nợ kỳ mới nhất, cho khung phân bổ dư nợ theo nhóm nợ. Chi tiết xem ở Trung tâm báo cáo. */
export function debtHighlight(reports: readonly DebtReport[]): DebtHighlight | null {
  const [current] = latestTwo(reports);
  return current ? { period: current.period, shares: debtGroupShares(current.rows) } : null;
}

export interface DisbursementHighlight {
  period: string;
  totals: DisbursementTotals;
  /** Các khoản của kỳ, khoản thiếu mã cán bộ đã gán theo khách hàng khi chắc chắn (như tab Thu nợ giải ngân). */
  rows: DisbursementRow[];
}

/** Thu nợ giải ngân kỳ mới nhất, cùng số với thẻ Tổng hợp khi chưa chọn cán bộ. */
export function disbursementHighlight(reports: readonly DisbursementReport[]): DisbursementHighlight | null {
  const [current] = latestTwo(reports);
  return current ? { period: current.period, totals: disbursementTotals(current.rows), rows: fillMissingOfficers(current.rows) } : null;
}
