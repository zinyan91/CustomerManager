import { disbursementPeriodLabel } from '../disbursementReport/periodLabel';
import type { DisbursementRow } from '../../types/disbursementReport';
import type { DebtGroupShares } from '../debtReport/groupShares';
import { periodLabel } from '../debtReport/transitions';
import type { KqkdSheet } from '../../types/businessResult';
import { actualOf } from '../businessResult/sheet';

/** Một dòng của khung "Dư nợ theo phương thức vay". */
export interface LoanMethodStat {
  method: string;
  count: number;
  amount: number;
  /** Số tiền là hạn mức cấp (thẻ tín dụng), không tính vào tỷ lệ dư nợ. */
  isGrantedLimit?: boolean;
}

/** Một dòng của khung "Phân bổ dư nợ theo nhóm nợ". */
export interface DebtGroupStat {
  group: number;
  count: number;
  amount: number;
}

export const REPORT_LOAN_METHODS = ['Hạn mức tín dụng', 'Cho vay từng lần', 'Cầm cố sổ tiết kiệm'] as const;
export type ReportLoanMethod = (typeof REPORT_LOAN_METHODS)[number];

/** Mã loại vay (cột TDCN_TDDN) viết hoa, gạch dưới đổi thành khoảng trắng: file xuất có lúc dùng "_", có lúc dùng " ". */
const normalizeProductCode = (code: string) => code.toUpperCase().replace(/_/g, ' ').replace(/\s+/g, ' ').trim();

const LIMIT_CODES = new Set(['TDCN CV BO SUNG VLD', 'TDCN CV BO SUNG VKD QUY MO NHO', 'TDDN CV BO SUNG VKD QUY MO NHO']);
const PLEDGE_CODES = new Set(['TDCN CV CAM CO STK VND']);

/** Phương thức vay theo mã loại vay của báo cáo thu nợ giải ngân; mã không thuộc hạn mức hay cầm cố là cho vay từng lần. */
export function loanMethodOfProduct(code: string): ReportLoanMethod {
  const key = normalizeProductCode(code);
  if (LIMIT_CODES.has(key)) return 'Hạn mức tín dụng';
  if (PLEDGE_CODES.has(key)) return 'Cầm cố sổ tiết kiệm';
  return 'Cho vay từng lần';
}

/** Dư nợ cuối kỳ theo phương thức vay, đếm số khoản còn dư nợ. */
export function loanMethodStatsFromReport(rows: readonly DisbursementRow[]): LoanMethodStat[] {
  const stats = new Map<ReportLoanMethod, LoanMethodStat>(REPORT_LOAN_METHODS.map(m => [m, { method: m, count: 0, amount: 0 }]));
  for (const r of rows) {
    if (r.closingBalance <= 0) continue;
    const s = stats.get(loanMethodOfProduct(r.loanType))!;
    s.count += 1;
    s.amount += r.closingBalance;
  }
  return [...stats.values()];
}

/** Nhóm nợ 1–5 của báo cáo nợ (đếm theo khách hàng) cho khung phân bổ. */
export const debtGroupStatsFromShares = (s: DebtGroupShares): DebtGroupStat[] =>
  s.groups.map(g => ({ group: g.group, count: g.count, amount: g.debt }));

export interface PortfolioStructure {
  loanMethodStats: LoanMethodStat[];
  debtGroupStats: DebtGroupStat[];
  methodNote?: string;
  groupNote?: string;
  groupCountUnit?: string;
}

export function depositBalanceFromKqkd(sheet: KqkdSheet | null): number | null {
  const deposit = sheet?.rows.find(row => row.id === 'huyDong');
  if (!sheet || !deposit) return null;
  const value = actualOf(sheet, deposit);
  return value === null ? null : Math.round(value * 1_000_000);
}

/**
 * Khung cơ cấu dư nợ của trưởng team: phương thức vay lấy từ báo cáo thu nợ giải ngân, nhóm nợ từ báo cáo nợ,
 * cùng kỳ mới nhất như khối Báo cáo đơn vị. Báo cáo nào chưa có thì khung đó trống.
 */
export function portfolioFromReports(
  debt: { period: string; shares: DebtGroupShares } | null | undefined,
  disbursement: { period: string; rows: readonly DisbursementRow[] } | null | undefined,
): PortfolioStructure {
  return {
    loanMethodStats: disbursement ? loanMethodStatsFromReport(disbursement.rows) : [],
    debtGroupStats: debt ? debtGroupStatsFromShares(debt.shares) : [],
    methodNote: disbursement ? `Thu nợ giải ngân ${disbursementPeriodLabel(disbursement.period)}` : 'Thu nợ giải ngân',
    groupNote: debt ? `Báo cáo nợ ${periodLabel(debt.period)}` : 'Báo cáo nợ',
    groupCountUnit: 'KH',
  };
}
