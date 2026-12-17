import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { parseKqkdImport } from '../importFiles';
import { applyKqkdImport, previewKqkdImport } from '../importPeriods';
import { defaultKqkdSheet } from '../seed';
import { prepareKqkdChatImport } from '../chatImport';

const csv = (name: string, text: string) => parseKqkdImport(new TextEncoder().encode(text), name);

describe('nạp báo cáo KQKD', () => {
  it('Felix dùng ngày trong CSV Huy động và tổng hợp hai tệp theo cùng quy tắc báo cáo', async () => {
    const files = [
      new File(['SODUQUYDOI\n2000000'], 'du-no.csv'),
      new File(['Mã khách hàng,Loai san pham,So du quy doi,Ngay bao cao\n001,FIXDEP,5000000,06/12/2026\n002,CurrentAccount,1000000,06/12/2026'], 'huy-dong.csv'),
    ];
    const record = { sheet: defaultKqkdSheet(), version: 7, updatedAt: null };
    const result = await prepareKqkdChatImport(files, record, true);
    expect(result.periods[0].preview.values).toEqual({ duNo: 2, huyDong: 6, casa: 1 });
    expect(result.sheet.rows.find(row => row.id === 'casa')?.values.c20261206).toBe(1);
    expect(result.version).toBe(7);
    expect(result.depositReports).toEqual([{ day: '2026-12-06', cifs: ['1'] }]);
    expect((await prepareKqkdChatImport(files, record, false)).depositReports).toEqual([]);
    await expect(prepareKqkdChatImport(files.slice(0, 1), record, true)).rejects.toThrow('Không xác định được ngày chốt');
  });

  it('Felix nhận riêng báo cáo dư nợ có ngày trong tên tệp', async () => {
    const file = new File(['SODUQUYDOI\n2000000'], 'TUNGNT12002_2002_LN_LN012_0001_20261209.csv');
    const result = await prepareKqkdChatImport([file], { sheet: defaultKqkdSheet(), version: 7, updatedAt: null }, true);
    expect(result.periods).toMatchObject([{ day: '2026-12-09', preview: { values: { duNo: 2 } } }]);
  });

  it('gom 10 tệp vào đúng 5 ngày chốt và phát hiện hai bản cùng loại một ngày', async () => {
    const files = Array.from({ length: 5 }, (_, index) => {
      const day = String(index + 1).padStart(2, '0');
      return [
        new File([`SODUQUYDOI\n${(index + 1) * 1_000_000}`], `du-no-202612${day}.csv`),
        new File([`Loai san pham,So du quy doi,Ngay bao cao\nFIXDEP,5000000,${day}/12/2026`], `huy-dong-${day}.csv`),
      ];
    }).flat().reverse();
    const record = { sheet: defaultKqkdSheet(), version: 7, updatedAt: null };
    const result = await prepareKqkdChatImport(files, record, true);
    expect(result.periods.map(({ day, preview }) => [day, preview.values.duNo])).toEqual([
      ['2026-12-01', 1], ['2026-12-02', 2], ['2026-12-03', 3], ['2026-12-04', 4], ['2026-12-05', 5],
    ]);
    expect(result.periods.every(({ filenames }) => filenames.length === 2)).toBe(true);
    await expect(prepareKqkdChatImport([...files, new File(['SODUQUYDOI\n999'], 'du-no-khac-20261201.csv')], record, true))
      .rejects.toThrow('Trùng loại báo cáo ngày 2026-12-01');
  });
  it('đọc ngày và số tiền từ ô Excel định dạng số', () => {
    const ws = XLSX.utils.aoa_to_sheet([
      ['Loại sản phẩm', 'Số dư quy đổi', 'Ngày báo cáo'],
      ['FIXDEPJ', 2_500_000, new Date('2026-12-06T00:00:00Z')],
    ]);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, ws, 'Huy động');
    const bytes = XLSX.write(book, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
    expect(parseKqkdImport(new Uint8Array(bytes), 'huy-dong.xlsx')).toEqual({
      kind: 'deposit', total: 2_500_000, casaAverage: 0, day: '2026-12-06',
    });
  });
  it('tính CASA bình quân đến ngày chốt từ cùng cột quy đổi sau khi loại FIXDEP và FIXDEPJ', () => {
    const debt = csv('du-no.csv', 'Số Tài khoản\tSODUQUYDOI\n0001\t 2,000,000 \n0002\t0');
    const deposit = csv('huy-dong.csv', 'Loai san pham,So du quy doi,So du binh quan,So du BQ quy doi,Ngay bao cao\n="fixdep",2000000,2100000,1900000,06/12/2026\nfixdepj,3000000,2900000,2500000,06/12/2026\nCurrentAccount,1000000,900000,800000,06/12/2026\nCurrentAccount,2000000,1800000,1700000,06/12/2026');
    const result = previewKqkdImport(defaultKqkdSheet(), '2026-12-06', [debt, deposit]);
    expect(result.values).toEqual({ duNo: 2, huyDong: 8, casa: 3 });
  });

  it('lấy CIF FIXDEP có số dư dương cho danh sách khách tiền gửi', () => {
    const deposit = csv('huy-dong.csv', 'Mã khách hàng,Loại sản phẩm,Số dư quy đổi,Ngày báo cáo\n="000321",FIXDEP,2000000,06/12/2026\n321,fixdep,10,06/12/2026\n00456,FIXDEP,0,06/12/2026\n000789,CurrentAccount,25,06/12/2026\n00123,FIXDEPJ,70,06/12/2026');
    expect(deposit).toMatchObject({ customerCifs: ['321'], total: 2_000_105, casaAverage: 25 });
  });

  it('nạp lại cùng ngày cập nhật CASA bình quân và giữ nguyên kỳ khác', () => {
    const original = applyKqkdImport(defaultKqkdSheet(), '2026-12-06', { casa: 12.5 });
    const text = 'Loai san pham,So du quy doi,Ngay bao cao\nCurrentAccount,5000000,06/12/2026';
    const draft = previewKqkdImport(original, '2026-12-06', [csv('huy-dong.csv', text)]);
    expect(draft.values).toEqual({ huyDong: 5, casa: 5 });
    const updated = applyKqkdImport(original, '2026-12-06', draft.values);
    const before = original.rows.find(row => row.id === 'casa')!.values;
    expect(updated.rows.find(row => row.id === 'casa')?.values).toEqual({ ...before, c20261206: 5 });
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

it('giữ riêng số tài khoản và số core, chặn tài khoản lặp trong cùng kỳ', () => {
  const header = 'Ngày báo cáo,CIF,Loại sản phẩm,Số dư quy đổi,Số tài khoản,Số TK core\n';
  const row = '15/12/2025,001,FIXDEP,5000000,="000012345678",="12345678"';
  expect(csv('test.csv', header + row)).toMatchObject({
    accounts: [{ account: '000012345678', core: '12345678' }],
  });
  expect(() => csv('test.csv', header + row + '\n' + row)).toThrow(/trùng số tài khoản/);
});
