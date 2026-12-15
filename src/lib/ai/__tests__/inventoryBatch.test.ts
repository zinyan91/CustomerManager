import { expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { INVENTORY_TEMPLATES } from '../../../data/inventoryTemplates';
import { buildInventoryLedgerWorkbookXlsx, inventoryLedgerFileName } from '../../inventoryLedgerExport';
import { readStockWorkbook } from '../inventoryWorkbook';
import { planStockImport } from '../inventoryBatch';

const row = { Id: '1', CategoryName: 'HTK Spa', Code: 'SP1', Name: 'Kem', Unit: 'Hộp',
  UnitPrice: 50, BeginningQty: 3, ImportQty: 1, ExportQty: 0, UpdatedAt: 'v1' };
function read(rows: unknown[][]) {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), 'Kho');
  return readStockWorkbook(XLSX.write(book, { type: 'array', bookType: 'xlsx' }), 'Kho.xlsx');
}

it('đọc đúng 80 dòng Spa từ file ba bảng, bỏ công nợ, tổng và cột giá trị', () => {
  const template = INVENTORY_TEMPLATES[1];
  const ctx = { categoryName: template.name, recordDate: '2026-12-15' };
  const items = template.items.map((item, i) => ({ ...item, id: String(i) }));
  const bytes = buildInventoryLedgerWorkbookXlsx({ items, receivables: [], payables: [] }, ctx);
  const rows = readStockWorkbook(bytes, inventoryLedgerFileName('all', ctx, 'xlsx'));
  expect(rows).toHaveLength(80);
  expect(rows[0]).toMatchObject({ nhomHang: template.name, maHang: items[0].code,
    tonDauKy: items[0].beginningQty, nhapTrongKy: items[0].importQty, xuatTrongKy: items[0].exportQty });
  expect(planStockImport(rows, [], '').changes).toHaveLength(80);
});

it('thêm và sửa trong một lô, giữ ô trống, nhận số 0 và bỏ dòng không đổi', () => {
  const rows = read([['Mã SP', 'Tên hàng', 'ĐVT', 'Đơn giá', 'SL nhập'],
    ['SP1', '', '', 0], ['SP2', 'Sữa', 'Hộp', '15.000', 2]]);
  const plan = planStockImport(rows, [row], 'HTK Spa');
  expect(plan.errors).toEqual([]);
  expect(plan.changes.map(p => p.mode)).toEqual(['update', 'create']);
  expect(plan.changes[0].payload).toMatchObject({ UnitPrice: 0, ImportQty: 1 });
  expect(plan.changes[1].payload.UnitPrice).toBe(15000);
  expect(planStockImport([{ ...rows[0], donGia: 50 }], [row], '').unchanged).toBe(1);
});

it('chặn mã trùng, số âm và thiếu nhóm cho hàng mới', () => {
  const rows = read([['Mã hàng','Đơn giá'], ['SP1', 1], ['sp1', 2]]);
  expect(planStockImport(rows, [row], '').errors.length).toBeGreaterThan(0);
  expect(planStockImport(rows.slice(0, 1), [], '').errors.length).toBeGreaterThan(0);
  expect(() => read([['Mã hàng','Đơn giá'], ['SP1', -1]])).toThrow(/2/);
});
