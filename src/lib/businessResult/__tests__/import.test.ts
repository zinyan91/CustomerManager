import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { parseKqkdImport } from '../importFiles';
import { applyKqkdImport, previewKqkdImport } from '../importPeriods';
import { defaultKqkdSheet } from '../seed';

const csv = (name: string, text: string) => parseKqkdImport(new TextEncoder().encode(text), name);

describe('nạp báo cáo KQKD', () => {
  it('đọc ngày và số tiền từ ô Excel định dạng số', () => {
    const ws = XLSX.utils.aoa_to_sheet([
      ['Loại sản phẩm', 'Số dư quy đổi', 'Ngày báo cáo'],
      ['FIXDEPJ', 2_500_000, new Date('2026-12-06T00:00:00Z')],
    ]);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, ws, 'Huy động');
    const bytes = XLSX.write(book, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
    expect(parseKqkdImport(new Uint8Array(bytes), 'huy-dong.xlsx')).toEqual({
      kind: 'deposit', term: 2_500_000, casa: 0, day: '2026-12-06',
    });
  });
  it('cộng số dư quy đổi và tách FIXDEP, FIXDEPJ khỏi CASA', () => {
    const debt = csv('du-no.csv', 'Số Tài khoản\tSODUQUYDOI\n0001\t 2,000,000 \n0002\t0');
    const deposit = csv('huy-dong.csv', 'Loai san pham,So du quy doi,Ngay bao cao\n="fixdep",2000000,06/12/2026\nfixdepj,3000000,06/12/2026\nCurrentAccount,1000000,06/12/2026');
    const result = previewKqkdImport(defaultKqkdSheet(), '2026-12-06', [debt, deposit]);
    expect(result.values).toEqual({ duNo: 2, huyDong: 5, casaCuoiNgay: 1 });
  });

  it('lấy CIF FIXDEP có số dư dương cho danh sách khách tiền gửi', () => {
    const deposit = csv('huy-dong.csv', 'Mã khách hàng,Loại sản phẩm,Số dư quy đổi,Ngày báo cáo\n="000321",FIXDEP,2000000,06/12/2026\n321,fixdep,10,06/12/2026\n00456,FIXDEP,0,06/12/2026\n000789,CurrentAccount,25,06/12/2026\n00123,FIXDEPJ,70,06/12/2026');
    expect(deposit).toMatchObject({ customerCifs: ['321'], term: 2_000_080, casa: 25 });
  });

  it('giữ một CIF mới và lấy mốc trước ngày nhập để nạp lại không cộng hai lần', () => {
    const newCustomers = csv('slkh.csv', 'Mã khách hàng\tOPENDDATE\n000123\t01/12/2026\n123\t01/12/2026\n00124\t19/10/2026');
    const base = defaultKqkdSheet();
    const a = previewKqkdImport(base, '2026-12-06', [newCustomers]);
    expect(a.values.soKh).toBe(2683);
    const updated = applyKqkdImport(base, '2026-12-06', a.values);
    expect(previewKqkdImport(updated, '2026-12-06', [newCustomers]).values.soKh).toBe(2683);
    expect(updated.columns.filter(c => c.label === '06/12/2026')).toHaveLength(1);
  });

  it('kiểm tra ngày chốt và dữ liệu tiền sai trước khi áp dụng', () => {
    const deposit = csv('huy-dong.csv', 'Loai san pham,So du quy doi,Ngay bao cao\nfixdep,2000000,06/12/2026');
    expect(() => previewKqkdImport(defaultKqkdSheet(), '2026-12-07', [deposit])).toThrow('06/12/2026');
    expect(() => csv('du-no.csv', 'SODUQUYDOI\nkhong-phai-so')).toThrow('dòng 2');
  });

  it('dùng mã tra cứu cho thẻ tín dụng và báo mã chưa phân loại', () => {
    const cards = csv('the.csv', 'CARD ID,PRODUC PLAN,APPROVED DATE\n0001,MS,01/12/2026\n0002,NPC_STAND,19/10/2026\n0003,UNKNOWN,01/12/2026');
    expect(previewKqkdImport(defaultKqkdSheet(), '2026-12-06', [cards]).values.the).toBe(2);
    expect(previewKqkdImport(defaultKqkdSheet(), '2026-12-06', [cards]).unknownCardPlans).toEqual(['UNKNOWN']);
  });

  it('bỏ dòng thẻ đóng và chỉ tính thẻ tín dụng còn mở cho KQKD', () => {
    const cards = csv('the.csv', 'CARD ID,CIF,CUST NAME,PRODUC PLAN,APPROVED DATE,DELIVERY METHOD\n0001,000012345,Khach A,MCCR_STAND,01/12/2026,S\n0002,000012345,Khach A,MCCR_STAND,01/12/2026,c\n0003,000012345,Khach A,NP_VCCS,01/12/2026,S');
    expect(cards).toMatchObject({
      kind: 'cards', count: 1, closedCount: 1, closedCardIds: ['0002'],
      rows: [{ cardId: '0001', contractNumber: null }, { cardId: '0003', contractNumber: null }],
    });
  });
});
