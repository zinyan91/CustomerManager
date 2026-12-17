import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import type { KqkdSheet } from '../../../types/businessResult';
import { actualOf, cellValue } from '../sheet';
import { buildKqkdWorkbook } from '../exportXlsx';

describe('Thu nhập từ lãi', () => {
  const sheet: KqkdSheet = {
    title: '',subtitle: '',unitNote: '',
    columns: [
      { id: 'period1', label: '01/12/2026', kind: 'value' },
      { id: 'period2', label: '06/12/2026', kind: 'value' },
      { id: 'diff', label: 'Chênh lệch', kind: 'diff', minuend: 'period2', subtrahend: 'period1' },
      { id: 'plan', label: 'Kế hoạch', kind: 'value' },
      { id: 'gap', label: 'GAP', kind: 'gap', plan: 'plan' },
      { id: 'blank', label: '07/12/2026', kind: 'value' },
    ],
    rows: [
      { id: 'thuNhapLai', label: 'Thu nhập từ lãi', unit: 'Triệu đồng', cumulative: true, sub: false, values: { period1: 999, period2: 999, blank: 42, plan: 50 } },
      { id: 'thuLaiHuyDong', label: 'Thu từ huy động', unit: 'Triệu đồng', cumulative: true, sub: true, values: { period1: 2.2, period2: 4 } },
      { id: 'thuLaiChoVay', label: 'Thu từ cho vay', unit: 'Triệu đồng', cumulative: true, sub: true, values: { period1: 1.1, period2: null } },
    ],
  };

  it('cộng hai dòng con theo kỳ, dùng tổng trong chênh lệch và GAP', () => {
    const total = sheet.rows[0];
    expect(sheet.columns.map(col => cellValue(sheet, total, col))).toEqual([3.3, 4, 0.7, 50, 42.7, null]);
    expect(actualOf(sheet, total)).toBe(7.3);
  });

  it('ghi tổng tính được vào file Excel', () => {
    const book = XLSX.read(buildKqkdWorkbook(sheet), { type: 'array' });
    expect(book.Sheets.KQKD.D4.v).toBe(0.7);
    expect(book.Sheets.KQKD.G4.v).toBe('-');
    expect(book.Sheets.KQKD.F4.v).toBe(42.7);
  });
});
