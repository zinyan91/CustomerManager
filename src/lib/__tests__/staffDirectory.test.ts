import { describe, expect, it } from 'vitest';
import { read, utils } from 'xlsx';
import { staffDirectory, staffWorkbook } from '../staffDirectory';

describe('Xuất Excel nhân sự', () => {
  it('giữ nguyên mã, lấy chức danh từ tài khoản và chia đúng hai nhóm', () => {
    const rows = staffDirectory([
      { code: '001', name: 'Lê Ánh', userId: 'a', updatedAt: '' },
      { code: '002', name: 'Trần An', position: 'teller_cashier', employeeCode: '012', updatedAt: '' },
    ], [{ id: 'a', role: 'user_admin', employeeCode: '008', rboLevel: null }]);
    const book = read(staffWorkbook(rows), { type: 'array' });
    expect(book.SheetNames).toEqual(['Nhân sự kinh doanh', 'Nhân sự quầy']);
    expect(book.SheetNames.map(name => utils.sheet_to_json(book.Sheets[name], { header: 1 }).slice(1))).toEqual([
      [[1, '001', 'Lê Ánh', '008', 'Trưởng nhóm bán hàng KHCN', 'SRBO']],
      [[1, '002', 'Trần An', '012', 'Giao dịch viên kiêm quỹ', 'GDV']],
    ]);
  });
});

it('ưu tiên nhân sự quầy đã lưu dù tài khoản liên kết có chức danh kinh doanh', () => {
  const rows = staffDirectory([
    { code: '001', name: 'A', position: 'controller', employeeCode: '009', userId: 'a', updatedAt: '' },
  ], [{ id: 'a', role: 'user', employeeCode: '008', rboLevel: 4 }]);
  expect(rows[0]).toMatchObject({
    group: 'transactions', role: 'GDV', position: 'Trưởng bộ phận DVKH', employeeCode: '009',
  });
});
