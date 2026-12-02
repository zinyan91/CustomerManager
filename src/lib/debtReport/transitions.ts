import type { DebtReport, DebtReportRow, DebtTransition, DebtTransitionKind } from '../../types/debtReport';

/** Nhóm nợ dùng để so sánh: nhóm tham chiếu CIC (nhóm cuối cùng để trích lập), thiếu thì lấy nhóm tự phân loại. */
export function effectiveGroup(row: Pick<DebtReportRow, 'cicGroup' | 'selfGroup'>): number | null {
  return row.cicGroup ?? row.selfGroup;
}

export const TRANSITION_LABELS: Record<DebtTransitionKind, string> = {
  worse: 'Chuyển nhóm xấu hơn',
  better: 'Chuyển nhóm tốt hơn',
  cic: 'Theo CIC',
  new: 'Khách hàng mới',
  closed: 'Không còn dư nợ',
};

const KIND_ORDER: DebtTransitionKind[] = ['worse', 'cic', 'better', 'new', 'closed'];

/** Các loại có thẻ tổng hợp; "cic" gộp vào thẻ Chuyển nhóm xấu hơn và Đổi nhóm, không có thẻ riêng. */
const CARD_KINDS: DebtTransitionKind[] = ['worse', 'better', 'new', 'closed'];

/** Chuyển nhóm xấu hơn: tăng nhóm tham chiếu CIC giữa hai kỳ, hoặc kỳ sau bị CIC kéo cao hơn tự phân loại. */
export const WORSE_KINDS: DebtTransitionKind[] = ['worse', 'cic'];

/** Đổi nhóm: xấu hơn (gồm theo CIC) và tốt hơn. */
export const CHANGED_KINDS: DebtTransitionKind[] = ['worse', 'better', 'cic'];

/**
 * So hai kỳ theo mã khách hàng. Một khách hàng có thể xuất hiện nhiều dòng: lấy nhóm cao nhất và cộng dư nợ.
 * Khách hàng giữ nguyên nhóm không đưa vào kết quả, trừ khi kỳ sau nhóm CIC cao hơn nhóm tự phân loại (loại "cic").
 */
export function compareDebtReports(prev: DebtReport, next: DebtReport): DebtTransition[] {
  const before = aggregateByCustomer(prev.rows);
  const after = aggregateByCustomer(next.rows);
  const result: DebtTransition[] = [];

  for (const [code, cur] of after) {
    const old = before.get(code);
    if (!old) {
      result.push(make('new', code, null, cur));
      continue;
    }
    if (old.group !== null && cur.group !== null && old.group !== cur.group) {
      result.push(make(cur.group > old.group ? 'worse' : 'better', code, old, cur));
    } else if (cur.self !== null && cur.group !== null && cur.self < cur.group) {
      result.push(make('cic', code, old, cur));
    }
  }
  for (const [code, old] of before) {
    if (!after.has(code)) result.push(make('closed', code, old, null));
  }

  return result.sort((a, b) =>
    KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind)
    || (b.toGroup ?? 0) - (a.toGroup ?? 0)
    || Math.max(b.toDebt, b.fromDebt) - Math.max(a.toDebt, a.fromDebt)
    || a.customerName.localeCompare(b.customerName, 'vi'));
}

export interface TransitionSummary {
  kind: DebtTransitionKind;
  count: number;
  /** Dư nợ kỳ sau; với "không còn trong kỳ sau" là dư nợ kỳ trước. */
  debt: number;
}

export function summarizeTransitions(list: DebtTransition[]): TransitionSummary[] {
  return CARD_KINDS.map(kind => {
    const items = list.filter(t => (kind === 'worse' ? WORSE_KINDS.includes(t.kind) : t.kind === kind));
    const debt = items.reduce((s, t) => s + (kind === 'closed' ? t.fromDebt : t.toDebt), 0);
    return { kind, count: items.length, debt };
  });
}

/** Một khách hàng trong một kỳ sau khi gộp các dòng cùng mã. */
export interface CustomerAgg {
  name: string;
  /** Nhóm tự phân loại cao nhất. */
  self: number | null;
  /** Nhóm tham chiếu CIC cao nhất (nhóm dùng để so sánh). */
  group: number | null;
  debt: number;
  provision: number;
  provisionDelta: number;
  lender: string;
}

const maxGroup = (a: number | null, b: number | null) => (a === null ? b : b === null ? a : Math.max(a, b));

/**
 * Gộp theo mã khách hàng: nhóm lấy cao nhất, tiền cộng dồn.
 * Khách hàng tất toán trong kỳ vẫn có dòng trong file (trống nhóm, dư nợ 0, chỉ còn hoàn nhập dự phòng):
 * coi như không còn trong kỳ đó.
 */
export function aggregateByCustomer(rows: DebtReportRow[]): Map<string, CustomerAgg> {
  const map = new Map<string, CustomerAgg>();
  for (const r of rows) {
    const g = effectiveGroup(r);
    const cur = map.get(r.customerCode);
    if (!cur) {
      map.set(r.customerCode, {
        name: r.customerName, self: r.selfGroup, group: g, debt: r.totalDebt, provision: r.provisionThisMonth,
        provisionDelta: r.provisionDelta, lender: r.higherGroupLender,
      });
      continue;
    }
    cur.self = maxGroup(cur.self, r.selfGroup);
    cur.group = maxGroup(cur.group, g);
    cur.debt += r.totalDebt;
    cur.provision += r.provisionThisMonth;
    cur.provisionDelta += r.provisionDelta;
    if (!cur.lender) cur.lender = r.higherGroupLender;
  }
  for (const [code, c] of map) {
    if (c.group === null && c.debt <= 0) map.delete(code);
  }
  return map;
}

function make(kind: DebtTransitionKind, code: string, old: CustomerAgg | null, cur: CustomerAgg | null): DebtTransition {
  return {
    kind,
    customerCode: code,
    customerName: (cur ?? old)?.name ?? '',
    fromGroup: old?.group ?? null,
    toSelfGroup: cur?.self ?? null,
    toGroup: cur?.group ?? null,
    fromDebt: old?.debt ?? 0,
    toDebt: cur?.debt ?? 0,
    toProvision: cur?.provision ?? 0,
    higherGroupLender: cur?.lender ?? old?.lender ?? '',
  };
}

export type DebtRowFilter = 'all' | 'group1' | 'group2to5';

export const DEBT_ROW_FILTER_LABELS: Record<DebtRowFilter, string> = {
  all: 'Toàn bộ',
  group1: 'Nhóm 1',
  group2to5: 'Nhóm 2–5',
};

/** Lọc theo nhóm nợ (tham chiếu CIC) và chuỗi tìm trong mã/tên khách hàng (không phân biệt dấu, hoa thường). */
export function filterDebtRows(rows: DebtReportRow[], filter: DebtRowFilter, query: string): DebtReportRow[] {
  const q = foldText(query.trim());
  return rows.filter(r => {
    const g = effectiveGroup(r) ?? 1;
    if (filter === 'group1' && g > 1) return false;
    if (filter === 'group2to5' && g < 2) return false;
    if (!q) return true;
    return r.customerCode.includes(q) || foldText(r.customerName).includes(q);
  });
}

export interface DebtReportTotals {
  totalDebt: number;
  provisionThisMonth: number;
  provisionLastMonth: number;
  provisionDelta: number;
}

export function debtReportTotals(rows: DebtReportRow[]): DebtReportTotals {
  return rows.reduce<DebtReportTotals>((t, r) => ({
    totalDebt: t.totalDebt + r.totalDebt,
    provisionThisMonth: t.provisionThisMonth + r.provisionThisMonth,
    provisionLastMonth: t.provisionLastMonth + r.provisionLastMonth,
    provisionDelta: t.provisionDelta + r.provisionDelta,
  }), { totalDebt: 0, provisionThisMonth: 0, provisionLastMonth: 0, provisionDelta: 0 });
}

function foldText(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase();
}

/** "2026-11-30" → "T11/2026". */
export function periodLabel(iso: string): string {
  const [y, m] = iso.split('-');
  return `T${Number(m)}/${y}`;
}
