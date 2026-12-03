import type { DebtReport } from '../../types/debtReport';
import type { DisbursementReport } from '../../types/disbursementReport';
import type { KqkdSheet } from '../../types/businessResult';
import { compareDebtReports, summarizeTransitions } from '../debtReport/transitions';
import { debtGroupShares, type DebtGroupShares } from '../debtReport/groupShares';
import { disbursementTotals, type DisbursementTotals } from '../disbursementReport/summary';
import { periodColumns } from '../businessResult/sheet';

/** Kỳ mới nhất và kỳ ngay trước (theo ngày kỳ báo cáo yyyy-mm-dd). */
function latestTwo<T extends { period: string }>(list: readonly T[]): [T | null, T | null] {
  const sorted = [...list].sort((a, b) => a.period.localeCompare(b.period));
  const n = sorted.length;
  return [sorted[n - 1] ?? null, sorted[n - 2] ?? null];
}

export interface DebtHighlight {
  period: string;
  shares: DebtGroupShares;
  /** Kỳ so sánh; null khi mới có một kỳ. */
  previousPeriod: string | null;
  /** Khách hàng chuyển nhóm xấu hơn so với kỳ trước (gồm theo CIC). */
  worse: { count: number; debt: number } | null;
}

/** Tóm tắt Báo cáo nợ kỳ mới nhất: tỷ lệ nhóm 1–5 và số khách hàng chuyển nhóm xấu hơn. */
export function debtHighlight(reports: readonly DebtReport[]): DebtHighlight | null {
  const [current, previous] = latestTwo(reports);
  if (!current) return null;
  const worse = previous ? summarizeTransitions(compareDebtReports(previous, current)).find(s => s.kind === 'worse') ?? null : null;
  return {
    period: current.period,
    shares: debtGroupShares(current.rows),
    previousPeriod: previous?.period ?? null,
    worse: worse ? { count: worse.count, debt: worse.debt } : null,
  };
}

export interface DisbursementHighlight {
  period: string;
  totals: DisbursementTotals;
}

/** Tóm tắt Thu nợ giải ngân kỳ mới nhất, cùng số với thẻ Tổng hợp khi chưa chọn cán bộ. */
export function disbursementHighlight(reports: readonly DisbursementReport[]): DisbursementHighlight | null {
  const [current] = latestTwo(reports);
  return current ? { period: current.period, totals: disbursementTotals(current.rows) } : null;
}

/** Nhãn cột mốc số liệu gần nhất có số của bảng Kết quả kinh doanh (bỏ cột kế hoạch); null khi chưa nhập gì. */
export function kqkdAsOf(sheet: KqkdSheet): string | null {
  const filled = periodColumns(sheet).filter(c => sheet.rows.some(r => typeof r.values[c.id] === 'number'));
  return filled[filled.length - 1]?.label ?? null;
}
