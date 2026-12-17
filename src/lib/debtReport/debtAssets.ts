import type { DebtCell, DebtColumn } from './tables';
import type { Collateral } from '../../types';
import { getEffectiveLtv } from '../collateralMath';

type AssetRow = { customer: { CifKh: string }; matchedCollaterals: Collateral[] };
export type DebtAssets = Map<string, Map<number, Collateral>>;

const cif = (code: string) => code.trim().replace(/^0+(?=\d+$)/, '');

export function indexDebtAssets(rows: AssetRow[]): DebtAssets {
  const result: DebtAssets = new Map();
  for (const { customer, matchedCollaterals } of rows) {
    const key = cif(customer.CifKh ?? '');
    if (!key || !matchedCollaterals.length) continue;
    const assets = result.get(key) ?? new Map<number, Collateral>();
    for (const asset of matchedCollaterals) assets.set(asset.Id, asset);
    result.set(key, assets);
  }
  return result;
}

type AssetCells = [name: string | null, value: number | null, ltv: number | null];

export function debtAssetCells(index: DebtAssets, code: string): AssetCells[] {
  const assets = index.get(cif(code));
  if (!assets?.size) return [[null, null, null]];
  return Array.from(assets.values(), (asset): AssetCells => [
    asset.Address?.trim() || asset.NewAddress?.trim() || asset.AssetType?.trim() || null,
    asset.AppraisedValue ?? asset.Value ?? null,
    getEffectiveLtv(asset) / 100,
  ]);
}

export const ASSET_COLUMNS: DebtColumn[] = [
  { header: 'Tên tài sản', perAsset: true, kind: 'text' },
  { header: 'Giá trị', perAsset: true, kind: 'money' },
  { header: 'LTV', perAsset: true, kind: 'percent' },
];

export function customerAssetRows<T extends { customerCode: string }>(
  list: T[], assets: DebtAssets,
  cells: (customer: T, index: number) => [DebtCell[], DebtCell[]],
) {
  const customerRowSpans: number[] = [];
  const rows = list.flatMap((customer, index) => {
    const items = debtAssetCells(assets, customer.customerCode);
    const [before, after] = cells(customer, index);
    return items.map((asset, position) => {
      customerRowSpans.push(position === 0 ? items.length : 0);
      return position === 0
        ? [...before, ...asset, ...after]
        : [...before.map(() => null), ...asset, ...after.map(() => null)];
    });
  });
  return { rows, customerRowSpans };
}
