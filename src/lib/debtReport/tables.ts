import { ASSET_COLUMNS, customerAssetRows, type DebtAssets } from './debtAssets';
import type { DebtReportRow, DebtTransition } from '../../types/debtReport';
import { debtReportTotals } from './transitions';

/**
 * Mô hình bảng dùng chung cho màn hình, Excel và bản in: cùng tiêu đề, cùng thứ tự cột.
 * kind quyết định căn lề và định dạng số.
 */
export type DebtColKind = 'index' | 'code' | 'text' | 'group' | 'money' | 'date' | 'count' | 'percent';

/** Vai trò nghiệp vụ của cột, dùng để tô màu ô (xem debtCellTone). */
export type DebtColRole = 'selfGroup' | 'cicGroup' | 'lender' | 'provision' | 'provisionDelta';

export interface DebtColumn {
  header: string;
  kind: DebtColKind;
  role?: DebtColRole;
  perAsset?: boolean;
}

export type DebtCell = string | number | null;

export interface DebtTable {
  columns: DebtColumn[];
  rows: DebtCell[][];
  customerRowSpans?: number[];
  /** Hàng TỔNG CỘNG: null ở cột không cộng. */
  totals: DebtCell[];
}

/** Các cột tô vàng của file gốc, theo đúng thứ tự trong file. */
export const DEBT_REPORT_COLUMNS: DebtColumn[] = [
  { header: 'STT', kind: 'index' },
  { header: 'Mã KH', kind: 'code' },
  { header: 'Tên khách hàng', kind: 'text' },
  { header: 'Nhóm nợ tự phân loại', kind: 'group', role: 'selfGroup' },
  { header: 'Nhóm nợ tham chiếu CIC', kind: 'group', role: 'cicGroup' },
  { header: 'Tổng dư nợ nội bảng', kind: 'money' },
  { header: 'TLDP cụ thể phải trích tháng này', kind: 'money', role: 'provision' },
  { header: 'TLDP đã trích tháng trước', kind: 'money', role: 'provision' },
  { header: '(Hoàn)/Bổ sung', kind: 'money', role: 'provisionDelta' },
  { header: 'TCTD có nhóm nợ cao hơn', kind: 'text', role: 'lender' },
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

export function buildTransitionTable(list: DebtTransition[], fromLabel: string, toLabel: string, assets: DebtAssets): DebtTable {
  const sum = (pick: (t: DebtTransition) => number) => list.reduce((s, t) => s + pick(t), 0);
  return {
    columns: [
      { header: 'STT', kind: 'index' },
      { header: 'Mã KH', kind: 'code' },
      { header: 'Tên khách hàng', kind: 'text' },
      { header: `Nhóm ${fromLabel}`, kind: 'group' },
      { header: `Nhóm tự phân loại ${toLabel}`, kind: 'group', role: 'selfGroup' },
      { header: `Nhóm CIC ${toLabel}`, kind: 'group', role: 'cicGroup' },
      { header: `Dư nợ ${fromLabel}`, kind: 'money' },
      { header: `Dư nợ ${toLabel}`, kind: 'money' },
      ...ASSET_COLUMNS,
      { header: `TLDP phải trích ${toLabel}`, kind: 'money', role: 'provision' },
      { header: 'TCTD có nhóm nợ cao hơn', kind: 'text', role: 'lender' },
    ],
    ...customerAssetRows(list, assets, (t, i) => [
      [i + 1, t.customerCode, t.customerName, t.fromGroup, t.toSelfGroup, t.toGroup, t.fromDebt, t.toDebt],
      [t.toProvision, t.higherGroupLender],
    ]),
    totals: [null, null, null, null, null, null, sum(t => t.fromDebt), sum(t => t.toDebt), null, null, null, sum(t => t.toProvision), null],
  };
}

const SUMMED: DebtColKind[] = ['money', 'count', 'percent'];

/** Số cột chữ đứng trước cột cộng đầu tiên: phần gộp ô "TỔNG CỘNG". */
export function totalLabelSpan(table: DebtTable): number {
  const first = table.columns.findIndex(c => SUMMED.includes(c.kind));
  return first > 0 ? first : 1;
}

/**
 * Màu theo nghĩa của ô:
 * higherGroup — nhóm CIC cao hơn nhóm tự phân loại, hoặc có TCTD nhóm nợ cao hơn;
 * provision — số dự phòng phải/đã trích; addition — bổ sung trích lập; release — hoàn nhập.
 */
export type DebtCellTone = 'higherGroup' | 'provision' | 'addition' | 'release';

export function debtCellTone(table: DebtTable, row: DebtCell[], col: number): DebtCellTone | null {
  const role = table.columns[col].role;
  const v = row[col];
  if (role === 'cicGroup') {
    const selfCol = table.columns.findIndex(c => c.role === 'selfGroup');
    const self = selfCol >= 0 ? row[selfCol] : null;
    return typeof v === 'number' && typeof self === 'number' && v > self ? 'higherGroup' : null;
  }
  if (role === 'lender') return typeof v === 'string' && v.trim() ? 'higherGroup' : null;
  if (typeof v !== 'number' || v === 0) return null;
  if (role === 'provision') return 'provision';
  if (role === 'provisionDelta') return v > 0 ? 'addition' : 'release';
  return null;
}

/** Hiển thị kiểu kế toán: âm trong ngoặc, 0 là "-". */
export function formatDebtCell(kind: DebtColKind, value: DebtCell, formatNumber: (n: number) => string): string {
  if (value === null || value === '') return '';
  if (kind === 'money' && typeof value === 'number') {
    if (value === 0) return '-';
    return value < 0 ? `(${formatNumber(-value)})` : formatNumber(value);
  }
  if (kind === 'percent' && typeof value === 'number') {
    return `${(value * 100).toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
  }
  if (kind === 'date' && typeof value === 'string') {
    const [y, m, d] = value.split('-');
    return d ? `${d}/${m}/${y}` : value;
  }
  return String(value);
}

export function debtCellRowSpan(table: DebtTable, row: number, column: number): number {
  return table.columns[column].perAsset ? 1 : (table.customerRowSpans?.[row] ?? 1);
}
