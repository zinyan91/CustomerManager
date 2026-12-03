import type { DebtReport } from '../../types/debtReport';
import type { DisbursementReport, DisbursementRow } from '../../types/disbursementReport';
import { aggregateByCustomer, compareDebtReports, WORSE_KINDS } from '../debtReport/transitions';
import { debtGroupShares, type DebtGroup, type DebtGroupShares } from '../debtReport/groupShares';
import { disbursementTotals, fillMissingOfficers, type DisbursementTotals } from '../disbursementReport/summary';
import { normalizeSearch } from '../officialDoc/normalize';

/** Kỳ mới nhất và kỳ ngay trước (theo ngày kỳ báo cáo yyyy-mm-dd). */
function latestTwo<T extends { period: string }>(list: readonly T[]): [T | null, T | null] {
  const sorted = [...list].sort((a, b) => a.period.localeCompare(b.period));
  const n = sorted.length;
  return [sorted[n - 1] ?? null, sorted[n - 2] ?? null];
}

/** Một khách hàng của kỳ báo cáo nợ (đã gộp các dòng cùng mã). */
export interface DebtCustomerRow {
  code: string;
  name: string;
  group: DebtGroup;
  /** Nhóm kỳ trước; null khi kỳ trước không có khách hàng này; undefined khi chưa có kỳ trước. */
  prevGroup: number | null | undefined;
  debt: number;
  provision: number;
  /** Chuyển nhóm xấu hơn so với kỳ trước (gồm theo CIC). */
  worse: boolean;
}

export interface DebtHighlight {
  period: string;
  shares: DebtGroupShares;
  /** Kỳ so sánh; null khi mới có một kỳ. */
  previousPeriod: string | null;
  customers: DebtCustomerRow[];
}

/**
 * Báo cáo nợ kỳ mới nhất cho dashboard: tỷ lệ nhóm 1–5 và danh sách khách hàng để lọc theo nhóm.
 * Xếp nhóm như tỷ lệ nhóm: nhóm cao nhất của khách hàng, trống cả hai cột nhóm mà còn dư nợ thì nhóm 1;
 * khách hàng tất toán trong kỳ (dư nợ 0, trống nhóm) không đưa vào.
 */
export function debtHighlight(reports: readonly DebtReport[]): DebtHighlight | null {
  const [current, previous] = latestTwo(reports);
  if (!current) return null;
  const before = previous ? aggregateByCustomer(previous.rows) : null;
  const worse = new Set(
    previous ? compareDebtReports(previous, current).filter(t => WORSE_KINDS.includes(t.kind)).map(t => t.customerCode) : [],
  );
  const customers: DebtCustomerRow[] = [];
  for (const [code, c] of aggregateByCustomer(current.rows)) {
    if (c.group === null && c.debt <= 0) continue;
    const group = (c.group ?? 1) as DebtGroup;
    if (group < 1 || group > 5) continue;
    customers.push({
      code, name: c.name, group, debt: c.debt, provision: c.provision,
      prevGroup: before ? before.get(code)?.group ?? null : undefined,
      worse: worse.has(code),
    });
  }
  customers.sort((a, b) => b.group - a.group || b.debt - a.debt);
  return { period: current.period, shares: debtGroupShares(current.rows), previousPeriod: previous?.period ?? null, customers };
}

/** Lọc danh sách nợ: một nhóm, "worse" (chuyển nhóm xấu hơn) hoặc tất cả; tìm theo mã hoặc tên không dấu. */
export type DebtListFilter = 'all' | 'worse' | DebtGroup;

export function filterDebtCustomers(rows: readonly DebtCustomerRow[], filter: DebtListFilter, query: string): DebtCustomerRow[] {
  const q = normalizeSearch(query.trim());
  return rows.filter(r => {
    if (filter === 'worse' && !r.worse) return false;
    if (typeof filter === 'number' && r.group !== filter) return false;
    return !q || r.code.includes(q) || normalizeSearch(r.name).includes(q);
  });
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
