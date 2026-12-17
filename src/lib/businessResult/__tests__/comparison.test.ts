import { expect, it } from 'vitest';
import { defaultKqkdSheet } from '../seed';
import { applyKqkdImport } from '../importPeriods';
import { detailColumns, changes } from '../comparison';

it('thay mốc tháng, giữ ngày trong tuần và sửa đúng ngày nhập lại', () => {
  let sheet = defaultKqkdSheet();
  for (const [day, duNo] of [['10', 90], ['16', 100], ['17', 103], ['16', 101]] as const) {
    sheet = applyKqkdImport(sheet, '2026-12-' + day, { duNo });
  }
  const row = sheet.rows.find(r => r.id === 'duNo')!;
  expect(detailColumns(sheet).filter(c => c.label.endsWith('/12/2026')).map(c => c.label)).toEqual(['17/12/2026']);
  expect(changes(sheet, row, 'week').map(p => p.delta)).toEqual([11, 2]);
  sheet = applyKqkdImport(sheet, '2026-12-31', { duNo: 100 });
  sheet = applyKqkdImport(sheet, '2027-01-01', { duNo: 0 });
  const updated = sheet.rows.find(r => r.id === 'duNo')!;
  expect(changes(sheet, updated, 'month').at(-1)?.delta).toBe(-100);
  expect(changes(sheet, updated, 'week').at(-1)?.delta).toBe(-100);
  expect(detailColumns(sheet).map(c => c.label)).toContain('31/12/2026');
});

it('giữ đủ bảy biến động và không gán dư nợ cũ cho ngày chỉ nhập thẻ', () => {
  let sheet = defaultKqkdSheet();
  for (let day = 10; day <= 17; day++) {
    sheet = applyKqkdImport(sheet, '2026-12-' + day, { duNo: day });
  }
  const row = sheet.rows.find(r => r.id === 'duNo')!;
  expect(changes(sheet, row, 'week').map(p => p.delta)).toEqual(Array(7).fill(1));
  sheet = applyKqkdImport(sheet, '2026-12-18', { the: 25 });
  expect(sheet.rows.find(r => r.id === 'duNo')!.values.c20261218).toBeUndefined();
  expect(changes(sheet, row, 'week').at(-1)?.to).toBe('17/12/2026');
});
