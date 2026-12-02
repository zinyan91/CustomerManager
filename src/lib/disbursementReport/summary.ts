import type { DisbursementRow } from '../../types/disbursementReport';
import type { DebtCell, DebtTable } from '../debtReport/tables';
import { officerName, type OfficerNames } from './officers';

export type DisbursementFilter = 'all' | 'disbursed' | 'collected' | 'settled';

export const DISBURSEMENT_FILTER_LABELS: Record<DisbursementFilter, string> = {
  all: 'Tất cả',
  disbursed: 'Giải ngân',
  collected: 'Thu nợ',
  settled: 'Tất toán',
};

/** Nhãn cho khoản chưa gán mã cán bộ. */
export const NO_OFFICER = '(Chưa gán)';

/** Tất toán trong kỳ: đầu kỳ còn dư nợ, cuối kỳ hết. */
export const isSettled = (r: DisbursementRow) => r.openingBalance > 0 && r.closingBalance <= 0;

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase();

/**
 * File để trống MANV_QLTK ở khoản mới giải ngân. Khách hàng đó có khoản khác trong cùng kỳ và mọi khoản đó do đúng
 * một cán bộ quản lý thì gán cán bộ ấy. Không có khoản khác hoặc nhiều cán bộ thì để trống.
 */
export function fillMissingOfficers(rows: DisbursementRow[]): DisbursementRow[] {
  const byCustomer = new Map<string, Set<string>>();
  for (const r of rows) {
    if (!r.officerCode) continue;
    if (!byCustomer.has(r.customerCode)) byCustomer.set(r.customerCode, new Set());
    byCustomer.get(r.customerCode)!.add(r.officerCode);
  }
  return rows.map(r => {
    if (r.officerCode) return r;
    const known = byCustomer.get(r.customerCode);
    return known?.size === 1 ? { ...r, officerCode: [...known][0] } : r;
  });
}

export interface DisbursementQuery {
  filter: DisbursementFilter;
  query: string;
  /** Mã cán bộ; `NO_OFFICER` là khoản chưa gán; null là mọi cán bộ. */
  officer: string | null;
  names: OfficerNames;
}

/** Lọc theo loại biến động, cán bộ quản lý và chuỗi tìm trong mã/tên khách hàng, tên cán bộ (không phân biệt dấu, hoa thường). */
export function filterDisbursementRows<R extends DisbursementRow>(rows: R[], { filter, query, officer, names }: DisbursementQuery): R[] {
  const q = fold(query.trim());
  return rows.filter(r => {
    if (filter === 'disbursed' && r.disbursed <= 0) return false;
    if (filter === 'collected' && r.collected <= 0) return false;
    if (filter === 'settled' && !isSettled(r)) return false;
    if (officer !== null && (r.officerCode || NO_OFFICER) !== officer) return false;
    return !q || r.customerCode.includes(q) || fold(r.customerName).includes(q) || fold(officerName(r.officerCode, names)).includes(q);
  });
}


export interface DisbursementTotals {
  openingBalance: number;
  disbursed: number;
  collected: number;
  closingBalance: number;
  /** Số khách hàng khác nhau. */
  customers: number;
  /** Số khoản giải ngân trong kỳ. */
  disbursedLoans: number;
  /** Số khoản tất toán trong kỳ. */
  settledLoans: number;
}

export function disbursementTotals(rows: DisbursementRow[]): DisbursementTotals {
  const t: DisbursementTotals = {
    openingBalance: 0, disbursed: 0, collected: 0, closingBalance: 0, customers: 0, disbursedLoans: 0, settledLoans: 0,
  };
  for (const r of rows) {
    t.openingBalance += r.openingBalance;
    t.disbursed += r.disbursed;
    t.collected += r.collected;
    t.closingBalance += r.closingBalance;
    if (r.disbursed > 0) t.disbursedLoans += 1;
    if (isSettled(r)) t.settledLoans += 1;
  }
  t.customers = new Set(rows.map(r => r.customerCode)).size;
  return t;
}

export interface OfficerSummary extends DisbursementTotals {
  officerCode: string;
}

/** Tổng hợp theo mã cán bộ quản lý; dư nợ cuối kỳ lớn trước, chưa gán xếp cuối. */
export function summarizeByOfficer(rows: DisbursementRow[]): OfficerSummary[] {
  const groups = new Map<string, DisbursementRow[]>();
  for (const r of rows) {
    const key = r.officerCode || NO_OFFICER;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(r);
  }
  return [...groups].map(([officerCode, list]) => ({ officerCode, ...disbursementTotals(list) }))
    .sort((a, b) => Number(a.officerCode === NO_OFFICER) - Number(b.officerCode === NO_OFFICER)
      || b.closingBalance - a.closingBalance);
}

/** Danh sách khoản vay: các cột tô vàng của file gốc, theo đúng thứ tự trong file. */
export function buildDisbursementTable(rows: DisbursementRow[], names: OfficerNames = {}): DebtTable {
  const t = disbursementTotals(rows);
  return {
    columns: [
      { header: 'STT', kind: 'index' },
      { header: 'Mã KH', kind: 'code' },
      { header: 'Tên khách hàng', kind: 'text' },
      { header: 'Dư nợ đầu kỳ', kind: 'money' },
      { header: 'Giải ngân', kind: 'money' },
      { header: 'Thu nợ', kind: 'money' },
      { header: 'Dư nợ cuối kỳ', kind: 'money' },
      { header: 'Ngày mở', kind: 'date' },
      { header: 'Ngày đáo hạn', kind: 'date' },
      { header: 'Hạn mức', kind: 'money' },
      { header: 'Loại vay', kind: 'text' },
      { header: 'Cán bộ quản lý', kind: 'text' },
    ],
    rows: rows.map((r, i) => [
      i + 1, r.customerCode, r.customerName, r.openingBalance, r.disbursed, r.collected, r.closingBalance,
      r.openDate, r.dueDate, r.limit, r.loanType, officerName(r.officerCode, names),
    ]),
    // Hạn mức lặp lại trên từng khoản của cùng hợp đồng nên không cộng.
    totals: [null, null, null, t.openingBalance, t.disbursed, t.collected, t.closingBalance, null, null, null, null, null],
  };
}

/**
 * Bảng tổng hợp theo cán bộ quản lý, có cột tăng/giảm dư nợ. Dòng tổng lấy từ toàn kỳ (`total`):
 * một khách hàng có khoản vay do nhiều cán bộ quản lý thì chỉ đếm một lần.
 */
export function buildOfficerTable(list: OfficerSummary[], total: DisbursementTotals, names: OfficerNames = {}): DebtTable {
  const line = (label: string | null, s: DisbursementTotals): DebtCell[] => [
    label, (label && names[label]) ?? null, s.customers, s.disbursedLoans, s.settledLoans, s.openingBalance, s.disbursed, s.collected,
    s.closingBalance, s.closingBalance - s.openingBalance,
  ];
  const totals = line(null, total);
  return {
    columns: [
      { header: 'Mã CB quản lý', kind: 'code' },
      { header: 'Tên cán bộ', kind: 'text' },
      { header: 'Số KH', kind: 'count' },
      { header: 'Khoản giải ngân', kind: 'count' },
      { header: 'Khoản tất toán', kind: 'count' },
      { header: 'Dư nợ đầu kỳ', kind: 'money' },
      { header: 'Giải ngân', kind: 'money' },
      { header: 'Thu nợ', kind: 'money' },
      { header: 'Dư nợ cuối kỳ', kind: 'money' },
      { header: 'Tăng/(giảm)', kind: 'money' },
    ],
    rows: list.map(s => line(s.officerCode, s)),
    totals,
  };
}
