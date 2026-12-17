import { debtAssetCells, type DebtAssets } from './debtAssets';
import type { DebtReport, GroupedDebtCustomer } from '../../types/debtReport';
import { aggregateByCustomer } from './transitions';
import type { DebtCell, DebtTable } from './tables';

/**
 * Tổng hợp khách hàng nợ nhóm 2–5 của một kỳ, đọc riêng từng kỳ (không cần kỳ so sánh):
 * nhóm do CIC kéo lên thấy được ngay trong một file. Có kỳ so sánh thì xếp thêm hiện hữu / mới vào nhóm.
 */
export function listGroupedDebt(current: DebtReport, previous: DebtReport | null): GroupedDebtCustomer[] {
  const before = previous ? aggregateByCustomer(previous.rows) : null;
  const list: GroupedDebtCustomer[] = [];
  for (const [code, c] of aggregateByCustomer(current.rows)) {
    if (c.group === null || c.group < 2) continue;
    const prevGroup = before ? before.get(code)?.group ?? null : undefined;
    list.push({
      customerCode: code,
      customerName: c.name,
      selfGroup: c.self,
      group: c.group,
      prevGroup,
      status: before ? ((prevGroup ?? 1) >= 2 ? 'existing' : 'new') : null,
      byCic: c.self !== null && c.self < c.group,
      totalDebt: c.debt,
      provision: c.provision,
      provisionDelta: c.provisionDelta,
      higherGroupLender: c.lender,
    });
  }
  return list.sort((a, b) => b.group - a.group || b.totalDebt - a.totalDebt || a.customerName.localeCompare(b.customerName, 'vi'));
}

export type GroupedDebtFilter = 'all' | 'existing' | 'new' | 'cic' | 'bad';

export const GROUPED_DEBT_FILTER_LABELS: Record<GroupedDebtFilter, string> = {
  all: 'Tất cả',
  bad: 'Nợ xấu (3–5)',
  existing: 'Hiện hữu',
  new: 'Mới vào nhóm',
  cic: 'Theo CIC',
};

export function filterGroupedDebt(list: GroupedDebtCustomer[], filter: GroupedDebtFilter): GroupedDebtCustomer[] {
  if (filter === 'existing' || filter === 'new') return list.filter(c => c.status === filter);
  if (filter === 'cic') return list.filter(c => c.byCic);
  if (filter === 'bad') return list.filter(c => c.group >= 3);
  return list;
}

export interface GroupedDebtBucket {
  count: number;
  existing: number;
  fresh: number;
  cic: number;
  debt: number;
  provision: number;
}

export interface GroupedDebtSummary {
  byGroup: (GroupedDebtBucket & { group: number })[];
  total: GroupedDebtBucket;
  /** Nợ xấu: nhóm 3–5. */
  bad: GroupedDebtBucket;
}

const emptyBucket = (): GroupedDebtBucket => ({ count: 0, existing: 0, fresh: 0, cic: 0, debt: 0, provision: 0 });

function add(b: GroupedDebtBucket, c: GroupedDebtCustomer) {
  b.count += 1;
  if (c.status === 'existing') b.existing += 1;
  if (c.status === 'new') b.fresh += 1;
  if (c.byCic) b.cic += 1;
  b.debt += c.totalDebt;
  b.provision += c.provision;
}

export function summarizeGroupedDebt(list: GroupedDebtCustomer[]): GroupedDebtSummary {
  const total = emptyBucket();
  const bad = emptyBucket();
  const groups = new Map<number, GroupedDebtBucket>();
  for (const c of list) {
    if (!groups.has(c.group)) groups.set(c.group, emptyBucket());
    add(groups.get(c.group)!, c);
    add(total, c);
    if (c.group >= 3) add(bad, c);
  }
  return {
    byGroup: [...groups].sort(([a], [b]) => a - b).map(([group, b]) => ({ group, ...b })),
    total,
    bad,
  };
}

/**
 * Bảng tổng hợp theo nhóm; withStatus = có kỳ so sánh thì thêm cột hiện hữu / mới vào nhóm.
 * Tỷ lệ trên tổng dư nợ nằm ở bảng nhóm 1–5 dùng chung (groupShares.ts).
 */
export function buildGroupedSummaryTable(s: GroupedDebtSummary, withStatus: boolean): DebtTable {
  const line = (label: string | null, b: GroupedDebtBucket): DebtCell[] => [
    label, b.count, ...(withStatus ? [b.existing, b.fresh] : []), b.debt, b.provision,
  ];
  const totals = line(null, s.total);
  return {
    columns: [
      { header: 'Nhóm nợ', kind: 'text' },
      { header: 'Số KH', kind: 'count' },
      ...(withStatus ? [{ header: 'Hiện hữu', kind: 'count' as const }, { header: 'Mới vào nhóm', kind: 'count' as const }] : []),
      { header: 'Dư nợ', kind: 'money' },
      { header: 'TLDP phải trích', kind: 'money', role: 'provision' },
    ],
    rows: s.byGroup.map(g => line(`Nhóm ${g.group}`, g)),
    totals,
  };
}

const STATUS_LABEL = { existing: 'Hiện hữu', new: 'Mới vào nhóm' } as const;

/** Bảng chi tiết KH nhóm 2–5; prevLabel null = không so sánh, bỏ cột nhóm kỳ trước và tình trạng. */
export function buildGroupedDebtTable(list: GroupedDebtCustomer[], prevLabel: string | null, assets: DebtAssets = new Map()): DebtTable {
  const sum = (pick: (c: GroupedDebtCustomer) => number) => list.reduce((s, c) => s + pick(c), 0);
  const withPrev = prevLabel !== null;
  const customerRowSpans: number[] = [];
  const rows = list.flatMap((c, i) => {
    const items = debtAssetCells(assets, c.customerCode);
    const before: DebtCell[] = [
      i + 1, c.customerCode, c.customerName, c.selfGroup, c.group, c.byCic ? 'CIC' : 'Tự phân loại',
      ...(withPrev ? [c.prevGroup ?? '—', c.status ? STATUS_LABEL[c.status] : null] : []),
      c.totalDebt,
    ];
    const after = [c.provision, c.provisionDelta, c.higherGroupLender];
    return items.map((asset, position) => {
      customerRowSpans.push(position === 0 ? items.length : 0);
      return position === 0
        ? [...before, ...asset, ...after]
        : [...before.map(() => null), ...asset, ...after.map(() => null)];
    });
  });
  return {
    columns: [
      { header: 'STT', kind: 'index' },
      { header: 'Mã KH', kind: 'code' },
      { header: 'Tên khách hàng', kind: 'text' },
      { header: 'Nhóm tự phân loại', kind: 'group', role: 'selfGroup' },
      { header: 'Nhóm tham chiếu CIC', kind: 'group', role: 'cicGroup' },
      { header: 'Xếp nhóm theo', kind: 'group' },
      ...(withPrev ? [{ header: `Nhóm ${prevLabel}`, kind: 'group' as const }, { header: 'Tình trạng', kind: 'group' as const }] : []),
      { header: 'Tổng dư nợ nội bảng', kind: 'money' },
      { header: 'Tên tài sản', perAsset: true, kind: 'text' },
      { header: 'Giá trị', perAsset: true, kind: 'money' },
      { header: 'LTV', perAsset: true, kind: 'percent' },
      { header: 'TLDP phải trích', kind: 'money', role: 'provision' },
      { header: '(Hoàn)/Bổ sung', kind: 'money', role: 'provisionDelta' },
      { header: 'TCTD có nhóm nợ cao hơn', kind: 'text', role: 'lender' },
    ],
    rows,
    customerRowSpans,
    totals: [
      null, null, null, null, null, null, ...(withPrev ? [null, null] : []),
      sum(c => c.totalDebt), null, null, null, sum(c => c.provision), sum(c => c.provisionDelta), null,
    ],
  };
}
