import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { parseLoanTrackingWorkbook } from './parseWorkbook';
import { buildLoanTrackingWorkbook } from './exportWorkbook';
import { splitChatReportFiles } from '../reports/splitChatReportFiles';

const headers = [
  'Mã đơn vị', 'Mã khách hàng', 'Tên khách hàng', 'Số Tài khoản', 'Lãi suất',
  ' DUCUOITCBS ', ' SODUQUYDOI ', 'NGAYDHTCBS', 'NEXTRATEDATE', 'NEXTDUEDATE', 'UDF_QLTK',
  'PAIDDATE', 'PAIDDATE',
];
const row = [1, '001', 'Khách hàng', '00012', 0, ' - ', 0, '07/12/2026', 46362, '', 123];

function workbook(rows: unknown[][]) {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), '1');
  return XLSX.write(book, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
}

describe('đọc file theo dõi khoản vay', () => {
  it('xuất số tài khoản và CIF dạng văn bản đủ số 0 khi ô nguồn là số', () => {
    const [loan] = parseLoanTrackingWorkbook(workbook([headers, [1, 123, 'Khách hàng', 456, ...row.slice(4)]]));
    const bytes = buildLoanTrackingWorkbook([{ ...loan, officerCode: '', officerName: '' }], '2026-12-07');
    const sheet = XLSX.read(bytes, { type: 'array' }).Sheets['Khoản vay'];
    expect(sheet.A2).toMatchObject({ t: 's', v: '000000000456' });
    expect(sheet.B2).toMatchObject({ t: 's', v: '000000123' });
  });

  it('nhận diện file khoản vay trong đợt đính kèm cùng báo cáo khác', async () => {
    const loan = new File([workbook([headers, row])], 'khoan-vay.xlsx');
    const kqkd = new File(['SODUQUYDOI\n1000'], 'kqkd.csv');
    expect(await splitChatReportFiles([loan, kqkd])).toMatchObject({
      kqkd: [loan, kqkd], disbursements: [],
      loanTracking: { filenames: ['khoan-vay.xlsx'], rows: [{ account: '00012', rate: 0, convertedBalance: 0 }] },
    });
  });

  it('gộp tệp khoản vay khác tài khoản và báo rõ nếu hai tệp trùng nhau', async () => {
    const first = new File([workbook([headers, row])], 'first.xlsx');
    const different = new File([workbook([headers, [...row.slice(0, 3), '00013', ...row.slice(4)]])], 'different.xlsx');
    const duplicate = new File([workbook([headers, row])], 'duplicate.xlsx');
    const { loanTracking } = await splitChatReportFiles([first, different]);
    expect(loanTracking?.rows.map(loan => loan.account)).toEqual(['00012', '00013']);
    await expect(splitChatReportFiles([first, duplicate])).rejects.toThrow('duplicate.xlsx: Số tài khoản 00012 bị trùng');
  });

  it('giữ đúng cột quy đổi, tên cán bộ và dòng tổng trong hai sheet', () => {
    const [loan] = parseLoanTrackingWorkbook(workbook([headers, row]));
    const book = XLSX.read(buildLoanTrackingWorkbook([
      { ...loan, balance: 10, convertedBalance: 25, officerCode: 'CB1', officerName: 'Nguyễn Văn An' },
    ], '2026-12-07'), { type: 'array' });
    for (const name of book.SheetNames) {
      const cells = XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[name], { header: 1 });
      expect(cells[0]).not.toContain('Dư nợ TCBS');
      expect(cells[0]).not.toContain('Mã CBQL');
      expect(cells[0]).not.toContain('Đơn vị');
      expect(cells[1][cells[0].indexOf('Cán bộ quản lý')]).toBe('Nguyễn Văn An');
      expect(cells[1]).not.toContain('CB1');
      const column = cells[0].indexOf('Dư nợ quy đổi');
      expect(cells[1][column]).toBe(25);
      expect(cells[2][column]).toBe(25);
    }
  });

  it('giữ số tài khoản, lãi suất 0, số dư quy đổi và ngày kiểu Excel', () => {
    expect(parseLoanTrackingWorkbook(workbook([headers, row]))).toMatchObject([{
      unitCode: '1', customerCode: '001', customerName: 'Khách hàng', account: '00012',
      rate: 0, sourceOfficerCode: '123', balance: null, convertedBalance: 0, maturity: '2026-12-07',
      nextRateDate: '2026-12-06', nextDueDate: null,
    }]);
  });

  it('báo lỗi nếu trùng số tài khoản trong cùng đơn vị', () => {
    expect(() => parseLoanTrackingWorkbook(workbook([headers, row, row]))).toThrow('Dòng 3');
  });

  it('báo lỗi nếu ô ngày sai và nếu thiếu cột bắt buộc', () => {
    expect(() => parseLoanTrackingWorkbook(workbook([headers, [...row.slice(0, 7), '31/02/2026']]))).toThrow('NGAYDHTCBS');
    expect(() => parseLoanTrackingWorkbook(workbook([['Số Tài khoản'], ['12']]))).toThrow('Thiếu cột');
  });
});

it('đọc chi tiết CSV LN012 và giữ nguồn dư nợ KQKD', async () => {
  const csv = [headers.join(','), '01,001,An,00012,14.95,100,100,05/02/2031,03/02/2027,15/01/2027'].join('\n');
  const file = new File([csv], 'LN012.csv');
  const result = await splitChatReportFiles([file]);
  expect(result.kqkd).toEqual([file]);
  expect(result.loanTracking?.rows).toMatchObject([{
    account: '00012', customerCode: '001', rate: 14.95, maturity: '2031-02-05',
    nextRateDate: '2027-02-03', nextDueDate: '2027-01-15', convertedBalance: 100,
  }]);
});

import { monthlyPaymentReply } from './monthlyPayment';

it('phân biệt ngày đã trả, thiếu chứng từ và trùng tên', () => {
  const data = parseLoanTrackingWorkbook(workbook([headers, [...row, '15/12/2026', '15/12/2026']]));
  const query = 'Khách hàng đã đóng tiền tháng này chưa?';
  expect(monthlyPaymentReply(query, data, '2026-12-17')).toContain('15/12/2026 trên 1/1');
  expect(monthlyPaymentReply(query, data, '2027-01-17')).toContain('Chưa thể kết luận');
  expect(monthlyPaymentReply(query, [...data, { ...data[0], customerCode: '002' }], '2026-12-17')).toContain('CIF nào');
});
