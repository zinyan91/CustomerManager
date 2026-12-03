import type { DebtReportRow } from '../../types/debtReport';
import { aggregateByCustomer } from './transitions';
import type { DebtTable } from './tables';

export const DEBT_GROUPS = [1, 2, 3, 4, 5] as const;
export type DebtGroup = (typeof DEBT_GROUPS)[number];

export interface DebtGroupShare {
  group: DebtGroup;
  /** Số khách hàng (đã gộp các dòng cùng mã). */
  count: number;
  debt: number;
  /**
   * Tỷ lệ dư nợ nhóm trên tổng dư nợ kỳ, 0–1, chưa làm tròn. Hiển thị 2 chữ số thập phân thì
   * tổng năm nhóm có thể lệch 0,01% so với 100%; mỗi nhóm vẫn đúng với dư nợ của nó.
   */
  share: number;
}

export interface DebtGroupShares {
  /** Luôn đủ nhóm 1–5, nhóm không có khách hàng thì bằng 0. */
  groups: DebtGroupShare[];
  count: number;
  /** Tổng dư nợ kỳ: mẫu số của tỷ lệ, bằng tổng dư nợ các nhóm. */
  debt: number;
}

/**
 * Tỷ lệ dư nợ theo nhóm 1–5 của một kỳ. Khách hàng gộp theo mã, xếp vào nhóm cao nhất
 * (nhóm tham chiếu CIC, thiếu thì nhóm tự phân loại), giống bảng nợ nhóm 2–5.
 * Khách hàng còn dư nợ mà trống cả hai cột nhóm tính vào nhóm 1, như bộ lọc Nhóm 1 của danh sách nợ.
 * Khách hàng tất toán trong kỳ (trống nhóm, dư nợ 0) không tính.
 */
export function debtGroupShares(rows: DebtReportRow[]): DebtGroupShares {
  const buckets = new Map<DebtGroup, { count: number; debt: number }>(DEBT_GROUPS.map(g => [g, { count: 0, debt: 0 }]));
  for (const c of aggregateByCustomer(rows).values()) {
    const b = buckets.get((c.group ?? 1) as DebtGroup);
    if (!b) continue;
    b.count += 1;
    b.debt += c.debt;
  }
  const list = DEBT_GROUPS.map(g => buckets.get(g)!);
  const debt = list.reduce((s, b) => s + b.debt, 0);
  const count = list.reduce((s, b) => s + b.count, 0);
  return {
    groups: DEBT_GROUPS.map((group, i) => ({ group, ...list[i], share: debt > 0 ? list[i].debt / debt : 0 })),
    count,
    debt,
  };
}

/** Bảng tỷ lệ nợ nhóm 1–5 cho bản in và Excel; hàng TỔNG CỘNG là 100% khi có dư nợ. */
export function buildGroupSharesTable(s: DebtGroupShares): DebtTable {
  return {
    columns: [
      { header: 'Nhóm nợ', kind: 'text' },
      { header: 'Số KH', kind: 'count' },
      { header: 'Dư nợ', kind: 'money' },
      { header: 'Tỷ lệ trên tổng dư nợ', kind: 'percent' },
    ],
    rows: s.groups.map(g => [`Nhóm ${g.group}`, g.count, g.debt, g.share]),
    totals: [null, s.count, s.debt, s.debt > 0 ? 1 : 0],
  };
}
