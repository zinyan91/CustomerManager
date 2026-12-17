import type { Collateral } from '../../types';
import type { DebtCell } from './tables';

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

export function debtAssetCells(index: DebtAssets, code: string, debt: number): DebtCell[] {
  const assets = index.get(cif(code));
  if (!assets) return [null, null, null];
  const list = [...assets.values()];
  const names = list.map(a => [a.AssetType, a.AssetCode || a.NewAddress || a.Address].filter(Boolean).join(' ') || '—');
  const values = list.map(a => a.AppraisedValue ?? a.Value);
  const total = values.every(v => v != null) ? values.reduce((sum, v) => sum + v, 0) : null;
  return [names.join(', '), total, total !== null && total > 0 ? debt / total : null];
}
