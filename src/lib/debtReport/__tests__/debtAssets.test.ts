import { expect, it } from 'vitest';
import { indexDebtAssets, debtAssetCells } from '../debtAssets';

it('ghép CIF, chỉ cộng mỗi tài sản một lần và giữ LTV 0%', () => {
  const land = { Id: 1, CustomerId: 2, AssetCode: 'Đất', AppraisedValue: 150 };
  const book = { ...land, Id: -1, AssetCode: 'Sổ', AppraisedValue: 50 };
  const assets = indexDebtAssets([
    { customer: { CifKh: '002' }, matchedCollaterals: [land] },
    { customer: { CifKh: '002' }, matchedCollaterals: [land, book] },
    { customer: { CifKh: '3' }, matchedCollaterals: [{ ...land, AppraisedValue: 0, Value: 100 }] },
  ]);
  expect(debtAssetCells(assets, '2', 100)).toEqual(['Đất, Sổ', 200, 0.5]);
  expect(debtAssetCells(assets, '002', 0)[2]).toBe(0);
  expect(debtAssetCells(assets, '3', 100)).toEqual(['Đất', 0, null]);
  expect(debtAssetCells(assets, '4', 100)).toEqual([null, null, null]);
});
