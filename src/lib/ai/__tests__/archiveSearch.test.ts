import { expect, it } from 'vitest';
import { archiveIdentity, archiveQuery, matchesArchivePath } from '../archiveSearch';
import type { Customer } from '../../../types';

const query = 'danh thi yen phuong';
const rows = ['001', '01'].map(CifKh => ({ FullName: 'DANH THI YEN PHUONG', CifKh }) as Customer);

it.each(['Vào kho tìm hồ sơ của Danh Thị Yến Phượng', 'Quét hồ sơ KH Danh Thi Yen Phuong trong kho lưu trữ',
  'Tìm hồ sơ của Danh Thị Yến Phượng trong kho rồi quét các tệp'])('nhận lệnh %s', message => {
  expect(archiveQuery(message)).toBe(query);
});

it('không quét khi hỏi hướng dẫn hoặc không có tên', () => {
  expect(archiveQuery('Hướng dẫn tìm hồ sơ KH Danh Thị Yến Phượng trong kho')).toBeUndefined();
  expect(archiveQuery('Vào kho tìm hồ sơ')).toBeUndefined();
});

it('tìm trong thư mục con và tệp theo tên hoặc CIF, giữ số 0 đầu', () => {
  const target = archiveIdentity(query, rows.slice(0, 1));
  expect(matchesArchivePath('KH/DANH_THI_YEN_PHUONG/2025/Tín dụng/HĐTD.pdf', target)).toBe(true);
  expect(matchesArchivePath('2026/001/KQĐG.pdf', target)).toBe(true);
  expect(matchesArchivePath('2026/01/KQĐG.pdf', target)).toBe(false);
  expect(matchesArchivePath('Danh Thi Yen Phuong/CIF 01/CCCD.pdf', target)).toBe(false);
  expect(matchesArchivePath('Danh Thi Yen PhuongAnh.pdf', target)).toBe(false);
  expect(() => archiveIdentity(query, rows)).toThrow('001, 01');
  expect(archiveQuery('Vào kho tìm hồ sơ CIF 001')).toBe('001');
});
