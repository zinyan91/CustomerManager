import * as XLSX from 'xlsx';
import { defaultKqkdSheet } from '../seed';
import { prepareKqkdChatImport } from '../chatImport';
import { expect, it } from 'vitest';
import { parseIncome, headings } from '../incomeExpense';

const rows = [['', '', 'PGD', 2002], ['BÁO CÁO NHANH THU NHẬP CHI PHÍ'], headings, [],
  ['A. THU HOẠT ĐỘNG', 0, null, -10], ['B. CHI HOẠT ĐỘNG', 2], ['E. LN trước thuế TNDN', -12]];
it('giữ số âm, số 0 và ô trống', () => {
  expect(parseIncome(rows)?.rows[0].values.slice(0,3)).toEqual([0,null,-10]);
});
it('từ chối ô lỗi và bảng bị cắt', () => {
  expect(() => parseIncome([...rows,['Chi', 'abc']])).toThrow();
  expect(() => parseIncome(rows.slice(0,-1))).toThrow();
});

it('chỉ thay đúng kỳ cùng đơn vị khi nạp lại', async () => {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), 'Sheet1');
  const file = (day:string) => new File([XLSX.write(book,{type:'array',bookType:'xlsx'})], 'BC_'+day+'.xlsx');
  const record = { sheet: defaultKqkdSheet(), version: 2, updatedAt: null };
  const first = await prepareKqkdChatImport([file('20250131'),file('20250228')],record,true);
  const next = await prepareKqkdChatImport([file('20250131')], {...record,sheet:first.sheet},true);
  expect(next.replaced).toHaveLength(1);
  expect(next.sheet.incomeReports?.map(r => r.day)).toEqual(['2025-02-28','2025-01-31']);
  expect(next.sheet.columns).toEqual(record.sheet.columns);
});
