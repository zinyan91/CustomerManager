import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { parseLoanTrackingWorkbook } from './parseWorkbook';
import { buildLoanTrackingWorkbook } from './exportWorkbook';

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
    expect(sheet.B2).toMatchObject({ t: 's', v: '000000000456' });
    expect(sheet.C2).toMatchObject({ t: 's', v: '000000123' });
  });

  it('giữ số tài khoản, lãi suất 0, số dư quy đổi và ngày kiểu Excel', () => {
    expect(parseLoanTrackingWorkbook(workbook([headers, row]))).toEqual([{
      unitCode: '1', customerCode: '001', customerName: 'Khách hàng', account: '00012',
      rate: 0, balance: null, convertedBalance: 0, maturity: '2026-12-07',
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
