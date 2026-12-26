import { cellValue } from '../sheet';
import { expect, it } from 'vitest';
import { defaultKqkdSheet } from '../seed';
import { applyKqkdImport } from '../importPeriods';
import { detailColumns, changes, weekChart, setComparison } from '../comparison';

it('chuyển các cột chênh lệch sang kỳ mới mà không sửa bảng đã lưu', () => {
  let s = defaultKqkdSheet();
  for (const [day, duNo] of [['2026-11-30', 105], ['2026-12-09', 96], ['2026-12-15', 93]] as const) {
    s = applyKqkdImport(s, day, { duNo });
  }
  s = setComparison(s, '+/- tuần', 'c20261215', 'c20261209');
  s = setComparison(s, '+/- tháng', 'c20261215', 'c20261130');
  s = applyKqkdImport(s, '2026-12-18', { duNo: 90 });
  s = applyKqkdImport(s, '2026-12-24', { duNo: 80 });
  const before = structuredClone(s);
  const cols = detailColumns(s);
  const row = s.rows.find(r => r.id === 'duNo')!;
  expect(cellValue(s, row, cols.find(c => c.label === '+/- tuần')!)).toBe(-10);
  expect(cellValue(s, row, cols.find(c => c.label === '+/- tháng')!)).toBe(-25);
  expect(cols.find(c => c.id === 'diffYear')).toMatchObject({ minuend: 'c20261224', subtrahend: 'c20251231' });
  expect(s).toEqual(before);
  const custom = setComparison(s, '+/- tuần', 'c20261224', 'c20261215');
  expect(detailColumns(custom).find(c => c.label === '+/- tuần')).toMatchObject({ subtrahend: 'c20261215' });
});

it('thay mốc tháng, giữ ngày trong tuần và sửa đúng ngày nhập lại', () => {
  let sheet = defaultKqkdSheet();
  for (const [day, duNo] of [['09', 90], ['16', 100], ['17', 103], ['16', 101]] as const) {
    sheet = applyKqkdImport(sheet, '2026-12-' + day, { duNo });
  }
  const row = sheet.rows.find(r => r.id === 'duNo')!;
  expect(detailColumns(sheet).filter(c => c.label.endsWith('/12/2026')).map(c => c.label)).toEqual(['17/12/2026']);
  expect(changes(sheet, row, 'week', '2026-12-17').map(p => p.delta)).toEqual([2]);
  sheet = applyKqkdImport(sheet, '2026-12-31', { duNo: 100 });
  sheet = applyKqkdImport(sheet, '2027-01-01', { duNo: 0 });
  const updated = sheet.rows.find(r => r.id === 'duNo')!;
  expect(changes(sheet, updated, 'month').at(-1)?.delta).toBe(-100);
  expect(changes(sheet, updated, 'week', '2027-01-01').at(-1)?.delta).toBe(-100);
  expect(detailColumns(sheet).map(c => c.label)).toContain('31/12/2026');
});

it('chỉ so sánh các ngày trong tuần và không gán dư nợ cũ cho ngày chỉ nhập thẻ', () => {
  let sheet = defaultKqkdSheet();
  for (let day = 10; day <= 17; day++) {
    sheet = applyKqkdImport(sheet, '2026-12-' + day, { duNo: day });
  }
  const row = sheet.rows.find(r => r.id === 'duNo')!;
  expect(changes(sheet, row, 'week', '2026-12-17').map(p => p.delta)).toEqual(Array(3).fill(1));
  sheet = applyKqkdImport(sheet, '2026-12-18', { the: 25 });
  expect(sheet.rows.find(r => r.id === 'duNo')!.values.c20261218).toBeUndefined();
  expect(changes(sheet, row, 'week', '2026-12-17').at(-1)?.to).toBe('17/12/2026');
});

it('không dùng ngày tuần trước, kể cả khi chưa có dữ liệu tuần này', () => {
  let sheet = defaultKqkdSheet();
  for (const day of [9, 13, 14, 15, 16, 17, 18, 19, 20]) {
    sheet = applyKqkdImport(sheet, '2026-12-' + String(day).padStart(2, '0'), { duNo: day });
  }
  const row = sheet.rows.find(r => r.id === 'duNo')!;
  expect(changes(sheet, row, 'week', '2026-12-14')).toEqual([]);
  expect(changes(sheet, row, 'week', '2026-12-17').map(p => p.delta)).toEqual([1, 1, 1]);
  expect(changes(sheet, row, 'week', '2026-12-20').map(p => p.delta)).toEqual([1, 1, 1, 1]);
  expect(changes(sheet, row, 'week', '2026-12-22')).toEqual([]);
});

it('xếp ba tháng theo thứ tự tăng dần qua năm, bỏ so sánh nếu thiếu tháng liền trước', () => {
  let sheet = defaultKqkdSheet();
  for (const day of ['2026-11-30', '2026-12-17', '2027-01-05']) {
    sheet = applyKqkdImport(sheet, day, { duNo: 200 });
  }
  const row = sheet.rows.find(r => r.id === 'duNo')!;
  expect(changes(sheet, row, 'month').map(p => p.to)).toEqual(['30/11/2026', '17/12/2026', '05/01/2027']);
  sheet = applyKqkdImport(sheet, '2027-03-01', { duNo: 305 });
  expect(changes(sheet, sheet.rows.find(r => r.id === 'duNo')!, 'month').map(p => p.to)).toEqual(['05/01/2027']);
});

it('ghi đủ năm thứ, phân biệt số 0 với mốc đầu và ngày chưa có số liệu', () => {
  let sheet = defaultKqkdSheet();
  for (const day of [14, 15, 17]) sheet = applyKqkdImport(sheet, '2026-12-' + day, { duNo: day === 17 ? 120 : 100 });
  const row = sheet.rows.find(r => r.id === 'duNo')!;
  const week = weekChart(sheet, row, '2026-12-17');
  expect(week.title).toBe('Tuần 3 (14–18/12)');
  expect(week.data.map(p => p.delta)).toEqual([null, 0, null, 20, null]);
  expect(weekChart(sheet, row, '2026-12-20').title).toBe(week.title);
  expect(weekChart(sheet, row, '2027-01-01').title).toBe('Tuần 1 (28/12–01/01)');
  expect(weekChart(sheet, row, '2027-01-04').title).toBe('Tuần 2 (04–08/01)');
});

it('so ngày chốt với cuối tuần làm việc trước và cuối tháng trước, không đổi bảng gốc', () => {
  let sheet = defaultKqkdSheet();
  for (const [day, duNo] of [['2026-11-30', 105], ['2026-12-11', 90], ['2026-12-13', 70],
    ['2026-12-16', 50], ['2026-12-17', 100]] as const) {
    sheet = applyKqkdImport(sheet, day, { duNo });
  }
  const before = structuredClone(sheet);
  const columns = detailColumns(sheet).filter(c => c.label === '+/- tuần' || c.label === '+/- tháng');
  expect(columns.map(c => c.label)).toEqual(['+/- tuần', '+/- tháng']);
  expect(columns.map(c => cellValue(sheet, sheet.rows.find(r => r.id === 'duNo')!, c))).toEqual([10, -5]);
  expect(sheet).toEqual(before);
});

it('không lấy tuần xa hơn khi thiếu mốc và so tháng qua năm kể cả số 0', () => {
  let sheet = applyKqkdImport(defaultKqkdSheet(), '2026-12-31', { duNo: 0 });
  sheet = applyKqkdImport(sheet, '2027-01-01', { duNo: 0 });
  const columns = detailColumns(sheet).filter(c => c.label === '+/- tuần' || c.label === '+/- tháng');
  expect(columns.map(c => cellValue(sheet, sheet.rows.find(r => r.id === 'duNo')!, c))).toEqual([null, 0]);
});
