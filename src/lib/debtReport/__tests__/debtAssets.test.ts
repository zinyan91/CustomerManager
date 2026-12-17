import { buildTransitionTable } from '../tables';
import { expect, it } from 'vitest';
import { indexDebtAssets, debtAssetCells } from '../debtAssets';
import { buildGroupedDebtTable, listGroupedDebt } from '../groupedDebt';
import { buildDebtReportPrintHtml, buildDebtReportWorkbook } from '../exportFiles';
import { read, utils } from 'xlsx';

const land = { Id: 1, CustomerId: 2, AssetCode: 'GCN-01', Address: 'Nhà phố', AppraisedValue: 150, LtvPercent: 65 };
const book = { Id: -1, CustomerId: 2, AssetCode: 'STK-02', AssetType: 'Tiền gửi / STK', Value: 50, LtvPercent: 100 };
const assets = indexDebtAssets([
  { customer: { CifKh: '002' }, matchedCollaterals: [land] },
  { customer: { CifKh: '002' }, matchedCollaterals: [land, book] },
  { customer: { CifKh: '3' }, matchedCollaterals: [{ ...land, LtvPercent: 0, AppraisedValue: 0, Value: 100 }] },
  { customer: { CifKh: '4' }, matchedCollaterals: [{ ...land, Address: '', NewAddress: 'Đất ở', AssetType: 'Hạn chế nhận TS', LtvPercent: undefined }] },
]);

it('ghép CIF, tách từng tài sản và giữ LTV theo hồ sơ kể cả 0%', () => {
  expect(debtAssetCells(assets, '2')).toEqual([['Nhà phố', 150, 0.65], ['Tiền gửi / STK', 50, 1]]);
  expect(debtAssetCells(assets, '3')).toEqual([['Nhà phố', 0, 0]]);
  expect(debtAssetCells(assets, '4')).toEqual([['Đất ở', 150, 0]]);
  expect(debtAssetCells(assets, '5')).toEqual([[null, null, null]]);
});

it('Excel giữ từng giá trị và LTV, không nhân đôi dư nợ và dự phòng', () => {
  const customers = listGroupedDebt({ period: '2026-11-30', fileName: 'f.xlsx', rows: [{
    customerCode: '002', customerName: 'KH', selfGroup: 2, cicGroup: 2, totalDebt: 100,
    provisionThisMonth: 10, provisionLastMonth: 0, provisionDelta: 10, higherGroupLender: '', period: null,
  }] }, null);
  const table = buildGroupedDebtTable(customers, null, assets);
  const bytes = buildDebtReportWorkbook([{ sheetName: 'KH', title: 'KH', table }]);
  const sheet = read(bytes, { type: 'array' }).Sheets.KH;
  const merges = sheet['!merges']?.map(range => utils.encode_range(range));
  for (const col of 'ABCDEFGKLM') expect(merges).toContain(`${col}3:${col}4`);
  for (const col of 'HIJ') expect(merges).not.toContain(`${col}3:${col}4`);
  const html = buildDebtReportPrintHtml([{ sheetName: 'KH', title: 'KH', table }], String);
  expect(html.match(/rowspan="2"/g)).toHaveLength(10);
  expect(html.match(/>002<\/td>/g)).toHaveLength(1);
  const rows = utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: null });
  expect(rows[2].slice(6, 12)).toEqual([100, 'Nhà phố', 150, 0.65, 10, 10]);
  expect(rows[3].slice(6, 12)).toEqual([null, 'Tiền gửi / STK', 50, 1, null, null]);
  expect(rows[4][6]).toBe(100);
  expect(rows[4][10]).toBe(10);
});

it('chuyển nhóm gộp thông tin khách hàng và giữ nguyên tổng của cả hai kỳ', () => {
  const table = buildTransitionTable([{
    customerCode: '002', customerName: 'KH', kind: 'worse', fromGroup: 1, toGroup: 2,
    toSelfGroup: 2, fromDebt: 120, toDebt: 100, toProvision: 10, higherGroupLender: '',
  }], 'T10', 'T11', assets);
  expect(table.customerRowSpans).toEqual([2, 0]);
  expect(table.rows[1].filter(v => v !== null)).toEqual(['Tiền gửi / STK', 50, 1]);
  expect(table.totals.slice(6)).toEqual([120, 100, null, null, null, 10, null]);
  const sheet = read(buildDebtReportWorkbook([{ sheetName: 'KH', title: 'KH', table }]), { type: 'array' }).Sheets.KH;
  expect(sheet['!merges']?.map(range => utils.encode_range(range))).toContain('H3:H4');
  expect(sheet.K4.v).toBe(1);
});
