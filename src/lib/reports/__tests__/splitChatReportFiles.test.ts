import { it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import { splitChatReportFiles } from '../splitChatReportFiles';

it('tách báo cáo năng lượng chưa có mẫu khỏi báo cáo dư nợ cùng lượt', async () => {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([
    ['ĐIỆN MẶT TRỜI', 'Tháng 12'], ['Trạm', 'Điện phát', 'Tự dùng', 'Điện bán'],
    ['A', 180, 20, 160], ['B', 220, 30, 190], ['Tổng', 400, 50, 350],
  ]), 'Sản lượng');
  const file = new File([XLSX.write(book, { type: 'array', bookType: 'xlsx' })], 'z.xlsx');
  const debt = new File(['SODUQUYDOI\n1000'], 'du-no.csv');
  const result = await splitChatReportFiles([file, debt]);
  expect(result.kqkd).toEqual([debt]);
  expect(result.unclassified).toEqual([file]);
  expect(result.loanTracking).toBeNull();
  expect(result.disbursements).toEqual([]);
});
