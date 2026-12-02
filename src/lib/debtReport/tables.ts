import type { DebtReportRow, DebtTransition } from '../../types/debtReport';
import { debtReportTotals } from './transitions';

/**
 * Mô hình bảng dùng chung cho màn hình, Excel và bản in: cùng tiêu đề, cùng thứ tự cột.
 * kind quyết định căn lề và định dạng số.
 */
export type DebtColKind = 'index' | 'code' | 'text' | 'group' | 'money' | 'date';

export interface DebtColumn {
  header: string;
  kind: DebtColKind;
}

export type DebtCell = string | number | null;

export interface DebtTable {
  columns: DebtColumn[];
  rows: DebtCell[][];
  /** Hàng TỔNG CỘNG: null ở cột không cộng. */
  totals: DebtCell[];
}

/** Các cột tô vàng của file gốc, theo đúng thứ tự trong file. */
export const DEBT_REPORT_COLUMNS: DebtColumn[] = [
  { header: 'STT', kind: 'index' },
  { header: 'Mã KH', kind: 'code' },
  { header: 'Tên khách hàng', kind: 'text' },
  { header: 'Nhóm nợ tự phân loại', kind: 'group' },
  { header: 'Nhóm nợ tham chiếu CIC', kind: 'group' },
  { header: 'Tổng dư nợ nội bảng', kind: 'money' },
  { header: 'TLDP cụ thể phải trích tháng này', kind: 'money' },
  { header: 'TLDP đã trích tháng trước', kind: 'money' },
  { header: '(Hoàn)/Bổ sung', kind: 'money' },
  { header: 'TCTD có nhóm nợ cao hơn', kind: 'text' },
  { header: 'Kỳ tự phân loại nợ', kind: 'date' },
];

export function buildDebtReportTable(rows: DebtReportRow[]): DebtTable {
  const t = debtReportTotals(rows);
  return {
    columns: DEBT_REPORT_COLUMNS,
    rows: rows.map((r, i) => [
      i + 1, r.customerCode, r.customerName, r.selfGroup, r.cicGroup, r.totalDebt,
      r.provisionThisMonth, r.provisionLastMonth, r.provisionDelta, r.higherGroupLender, r.period,
    ]),
    totals: [null, null, null, null, null, t.totalDebt, t.provisionThisMonth, t.provisionLastMonth, t.provisionDelta, null, null],
  };
}

export function buildTransitionTable(list: DebtTransition[], fromLabel: string, toLabel: string): DebtTable {
  const sum = (pick: (t: DebtTransition) => number) => list.reduce((s, t) => s + pick(t), 0);
  return {
    columns: [
      { header: 'STT', kind: 'index' },
      { header: 'Mã KH', kind: 'code' },
      { header: 'Tên khách hàng', kind: 'text' },
      { header: `Nhóm ${fromLabel}`, kind: 'group' },
      { header: `Nhóm ${toLabel}`, kind: 'group' },
      { header: `Dư nợ ${fromLabel}`, kind: 'money' },
      { header: `Dư nợ ${toLabel}`, kind: 'money' },
      { header: `TLDP phải trích ${toLabel}`, kind: 'money' },
      { header: 'TCTD có nhóm nợ cao hơn', kind: 'text' },
    ],
    rows: list.map((t, i) => [
      i + 1, t.customerCode, t.customerName, t.fromGroup, t.toGroup,
      t.fromDebt, t.toDebt, t.toProvision, t.higherGroupLender,
    ]),
    totals: [null, null, null, null, null, sum(t => t.fromDebt), sum(t => t.toDebt), sum(t => t.toProvision), null],
  };
}

/** Số cột chữ đứng trước cột tiền đầu tiên: phần gộp ô "TỔNG CỘNG". */
export function totalLabelSpan(table: DebtTable): number {
  const first = table.columns.findIndex(c => c.kind === 'money');
  return first > 0 ? first : 1;
}

/** Hiển thị kiểu kế toán: âm trong ngoặc, 0 là "-". */
export function formatDebtCell(kind: DebtColKind, value: DebtCell, formatNumber: (n: number) => string): string {
  if (value === null || value === '') return '';
  if (kind === 'money' && typeof value === 'number') {
    if (value === 0) return '-';
    return value < 0 ? `(${formatNumber(-value)})` : formatNumber(value);
  }
  if (kind === 'date' && typeof value === 'string') {
    const [y, m, d] = value.split('-');
    return d ? `${d}/${m}/${y}` : value;
  }
  return String(value);
}
