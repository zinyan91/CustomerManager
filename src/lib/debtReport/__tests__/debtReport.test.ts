import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { excelSerialToIso, normalizeHeader, parseDebtReportWorkbook, toIsoDate } from '../parseWorkbook';
import { compareDebtReports, debtReportTotals, filterDebtRows, summarizeTransitions } from '../transitions';
import type { DebtReport, DebtReportRow } from '../../../types/debtReport';
import { buildDebtReportTable } from '../tables';
import { assertDebtReportRows } from '../validate';
import { buildDebtReportPrintHtml, buildDebtReportWorkbook } from '../exportFiles';

function workbook(rows: unknown[][], sheetName = 'TUNGNT12002_2002___0002_2026113'): ArrayBuffer {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), sheetName);
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
}

const HEADER_T11 = [
  'MA KH', 'TÊN KH', 'DN/CN', 'MA TTKD', 'TÊN TTKD', 'NHÓM NỢ TỰ PHÂN LOẠI', 'CIC ', 'NHÓM NỢ THAM CHIẾU CIC ', 'KH CC COVID',
  ' DU NO CHO VAY', 'DU NO THE', 'TONG DU NO NOI BANG', 'TỔNG TLDP CỤ THỂ PHẢI TRÍCH THÁNG NÀY', 'TỔNG TLDP ĐÃ TRÍCH THÁNG TRƯỚC',
  '(HOÀN)/ BỔ SUNG', 'TÊN TCTD CÓ NHÓM NỢ CAO HƠN', 'DP CHUNG PHẢI TRÍCH THÁNG NÀY', 'KỲ TỰ PHÂN LOẠI NỢ', 'KỲ CIC',
];

describe('parseDebtReportWorkbook', () => {
  it('chuẩn hóa tiêu đề có dấu, khoảng trắng và ngoặc', () => {
    expect(normalizeHeader('NHÓM NỢ THAM CHIẾU CIC ')).toBe('NHOM NO THAM CHIEU CIC');
    expect(normalizeHeader('(HOÀN)/ BỔ SUNG')).toBe('HOAN BO SUNG');
    expect(normalizeHeader('TỔNG TLDP ĐÃ TRÍCH THÁNG TRƯỚC')).toBe('TONG TLDP DA TRICH THANG TRUOC');
  });

  it('đổi số ngày Excel sang ngày ISO và từ chối ngày lịch không tồn tại', () => {
    expect(excelSerialToIso(46326)).toBe('2026-10-31');
    expect(excelSerialToIso(46356)).toBe('2026-11-30');
    expect(toIsoDate('30/11/2026')).toBe('2026-11-30');
    expect(toIsoDate('29/02/2024')).toBe('2024-02-29');
    expect(toIsoDate('31/02/2026')).toBeNull();
    expect(toIsoDate('29/02/2025')).toBeNull();
    expect(toIsoDate('2026-02-31')).toBeNull();
    expect(toIsoDate('31/04/2026')).toBeNull();
  });

  it('bảo toàn số 0 đầu của MA KH khi ô Excel lưu kiểu số định dạng 000000000 hoặc chuỗi công thức', () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ['', ''],
      HEADER_T11,
      [5430448, 'KH SO', 'CN', '2002', 'PGD', '1', '1', '1', 'KO', 100, '', 100, 0, 0, 0, '', 0, 46356, 46326],
      ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''],
      ['="000123"', 'KH CHUOI', 'CN', '2002', 'PGD', '1', '1', '1', 'KO', 200, '', 200, 0, 0, 0, '', 0, 46356, 46326],
    ]);
    ws['A3'].z = '000000000';
    XLSX.utils.book_append_sheet(wb, ws, 'TUNGNT12002_2002___0002_2026113');
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    const parsed = parseDebtReportWorkbook(buf, 'leading-zero.xlsx');
    expect(parsed.rows.map(r => r.customerCode)).toEqual(['005430448', '000123']);
  });

  it('đọc đúng các cột vàng theo tên, giữ số 0 đầu mã KH, ô trống là 0', () => {
    const buf = workbook([
      HEADER_T11,
      ['005430448', 'QUACH THU PHUONG', 'CN', '2002', 'PGD', '1', '2', '2', 'KO', 1_900_000_000, '', 1_900_000_000, 25_724_856, 0, 25_724_856, '830-Home Credit', 14_250_000, 46356, 46326],
      ['003047209', 'PHAM NGOC CANH', 'CN', '2002', 'PGD', '1', '0', '1', 'KO', 2_400_000_000, '', 2_400_000_000, 0, '', 0, '', 18_000_000, 46356, 46326],
      ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''],
    ]);
    const report = parseDebtReportWorkbook(buf, 'DS NO NHOM T11.xlsx');
    expect(report.period).toBe('2026-11-30');
    expect(report.rows).toHaveLength(2);
    expect(report.rows[0]).toEqual({
      customerCode: '005430448', customerName: 'QUACH THU PHUONG', selfGroup: 1, cicGroup: 2,
      totalDebt: 1_900_000_000, provisionThisMonth: 25_724_856, provisionLastMonth: 0, provisionDelta: 25_724_856,
      higherGroupLender: '830-Home Credit', period: '2026-11-30',
    });
    expect(report.rows[1].provisionLastMonth).toBe(0);
  });

  it('đọc được file tháng 10 có thứ tự cột khác (không có DN/CN, TTKD)', () => {
    const buf = workbook([
      ['MA KH', 'TÊN KH', 'NHÓM NỢ TỰ PHÂN LOẠI', 'CIC ', 'NHÓM NỢ THAM CHIẾU CIC ', 'KH CC COVID', ' DU NO CHO VAY', 'DU NO THE',
        'TONG DU NO NOI BANG', 'TỔNG TLDP CỤ THỂ PHẢI TRÍCH THÁNG NÀY', 'TỔNG TLDP ĐÃ TRÍCH THÁNG TRƯỚC', '(HOÀN)/ BỔ SUNG',
        'TÊN TCTD CÓ NHÓM NỢ CAO HƠN', 'DP CHUNG PHẢI TRÍCH THÁNG NÀY', 'KỲ TỰ PHÂN LOẠI NỢ', 'KỲ CIC'],
      ['005113856', 'NGUYEN THI DEP', '3', '0', '3', 'KO', 151_626_000, '', 151_626_000, 0, 0, 0, '', 1_137_195, 46326, 46326],
    ], 'TUNGNT12002_2002___0001_2026103');
    const report = parseDebtReportWorkbook(buf, 'T10.xlsx');
    expect(report.period).toBe('2026-10-31');
    expect(report.rows[0]).toMatchObject({ customerCode: '005113856', selfGroup: 3, cicGroup: 3, totalDebt: 151_626_000 });
  });

  it('lấy kỳ theo tên sheet khi cột kỳ trống', () => {
    const header = HEADER_T11;
    const row = ['1', 'A', '', '', '', '1', '0', '1', 'KO', 1, '', 1, 0, 0, 0, '', 0, '', ''];
    expect(parseDebtReportWorkbook(workbook([header, row]), 'x.xlsx').period).toBe('2026-11-30');
  });

  it('báo lỗi rõ khi không phải file báo cáo nợ', () => {
    expect(() => parseDebtReportWorkbook(workbook([['A', 'B'], [1, 2]]), 'sai.xlsx')).toThrow(/MA KH/);
    expect(() => parseDebtReportWorkbook(workbook([['MA KH', 'TÊN KH'], ['1', 'A']]), 'thieu.xlsx')).toThrow(/thiếu cột/);
  });
});

function row(code: string, name: string, cic: number | null, debt: number, extra: Partial<DebtReportRow> = {}): DebtReportRow {
  return {
    customerCode: code, customerName: name, selfGroup: cic, cicGroup: cic, totalDebt: debt,
    provisionThisMonth: 0, provisionLastMonth: 0, provisionDelta: 0, higherGroupLender: '', period: null, ...extra,
  };
}

const report = (period: string, rows: DebtReportRow[]): DebtReport => ({ period, fileName: `${period}.xlsx`, rows });

describe('compareDebtReports', () => {
  const t10 = report('2026-10-31', [
    row('1', 'GIU NGUYEN', 1, 100),
    row('2', 'XAU DI', 1, 200),
    row('3', 'TOT LEN', 3, 300),
    row('4', 'TAT TOAN', 1, 400),
  ]);
  const t11 = report('2026-11-30', [
    row('1', 'GIU NGUYEN', 1, 90),
    row('2', 'XAU DI', 2, 200, { provisionThisMonth: 10, higherGroupLender: '830-HC' }),
    row('3', 'TOT LEN', 1, 250),
    row('5', 'MOI', 1, 500),
  ]);

  it('phân loại xấu đi, tốt lên, mới, không còn; bỏ khách hàng giữ nhóm', () => {
    const list = compareDebtReports(t10, t11);
    expect(list.map(t => [t.kind, t.customerCode, t.fromGroup, t.toGroup])).toEqual([
      ['worse', '2', 1, 2],
      ['better', '3', 3, 1],
      ['new', '5', null, 1],
      ['closed', '4', 1, null],
    ]);
    expect(list[0]).toMatchObject({ toDebt: 200, toProvision: 10, higherGroupLender: '830-HC' });
  });

  it('dùng nhóm tham chiếu CIC, không phải nhóm tự phân loại', () => {
    const a = report('2026-10-31', [row('9', 'CIC', 1, 1, { selfGroup: 1, cicGroup: 1 })]);
    const b = report('2026-11-30', [row('9', 'CIC', 1, 1, { selfGroup: 1, cicGroup: 2 })]);
    expect(compareDebtReports(a, b)).toMatchObject([{ kind: 'worse', fromGroup: 1, toGroup: 2 }]);
  });

  it('gộp nhiều dòng cùng mã: lấy nhóm cao nhất, cộng dư nợ', () => {
    const a = report('2026-10-31', [row('7', 'X', 1, 10)]);
    const b = report('2026-11-30', [row('7', 'X', 1, 10), row('7', 'X', 3, 5)]);
    expect(compareDebtReports(a, b)).toMatchObject([{ kind: 'worse', toGroup: 3, toDebt: 15 }]);
  });

  it('nhóm không đổi nhưng kỳ sau nhóm CIC cao hơn tự phân loại: loại "cic", tính vào thẻ Chuyển nhóm xấu hơn', () => {
    const a = report('2026-10-31', [
      row('8', 'HC', 2, 50, { selfGroup: 1, cicGroup: 2 }),
      row('9', 'GIU', 2, 10),
      row('10', 'XAU', 1, 30),
    ]);
    const b = report('2026-11-30', [
      row('8', 'HC', 2, 50, { selfGroup: 1, cicGroup: 2 }),
      row('9', 'GIU', 2, 10),
      row('10', 'XAU', 2, 30),
    ]);
    const list = compareDebtReports(a, b);
    expect(list.map(t => [t.kind, t.customerCode])).toEqual([
      ['worse', '10'],
      ['cic', '8'],
    ]);
    expect(list[1]).toMatchObject({ kind: 'cic', customerCode: '8', fromGroup: 2, toSelfGroup: 1, toGroup: 2 });
    expect(summarizeTransitions(list)).toEqual([
      { kind: 'worse', count: 2, debt: 80 },
      { kind: 'better', count: 0, debt: 0 },
      { kind: 'new', count: 0, debt: 0 },
      { kind: 'closed', count: 0, debt: 0 },
    ]);
  });

  it('tổng hợp số khách hàng và dư nợ theo loại', () => {
    const summary = summarizeTransitions(compareDebtReports(t10, t11));
    expect(summary).toEqual([
      { kind: 'worse', count: 1, debt: 200 },
      { kind: 'better', count: 1, debt: 250 },
      { kind: 'new', count: 1, debt: 500 },
      { kind: 'closed', count: 1, debt: 400 },
    ]);
  });
});

describe('filterDebtRows / debtReportTotals', () => {
  const rows = [
    row('003', 'Nguyễn Thị Đẹp', 3, 100, { provisionThisMonth: 5, provisionLastMonth: 2, provisionDelta: 3 }),
    row('004', 'VO TAN LAP', 1, 200, { provisionDelta: -1 }),
  ];

  it('lọc theo nhóm và tìm không dấu, không phân biệt hoa thường mã KH', () => {
    expect(filterDebtRows(rows, 'group2to5', '').map(r => r.customerCode)).toEqual(['003']);
    expect(filterDebtRows(rows, 'group1', '').map(r => r.customerCode)).toEqual(['004']);
    expect(filterDebtRows(rows, 'all', 'nguyen thi dep').map(r => r.customerCode)).toEqual(['003']);
    expect(filterDebtRows(rows, 'all', '004').map(r => r.customerCode)).toEqual(['004']);
    const alpha = [row('CIF003', 'Nguyễn Thị Đẹp', 3, 100)];
    expect(filterDebtRows(alpha, 'all', 'cif003').map(r => r.customerCode)).toEqual(['CIF003']);
  });

  it('cộng đúng các cột tiền, kể cả hoàn nhập âm', () => {
    expect(debtReportTotals(rows)).toEqual({ totalDebt: 300, provisionThisMonth: 5, provisionLastMonth: 2, provisionDelta: 2 });
  });
});

describe('xuất file', () => {
  const rows = [row('003', 'A', 3, 100, { provisionDelta: -5 }), row('004', 'B', 1, 200)];
  const sections = [{ sheetName: 'Bao cao no T11-2026', title: 'Báo cáo nợ T11/2026', table: buildDebtReportTable(rows) }];

  it('bản in A4 ngang, Times New Roman, TỔNG CỘNG là hàng cuối, số âm trong ngoặc', () => {
    const html = buildDebtReportPrintHtml(sections, n => n.toLocaleString('vi-VN'));
    expect(html).toContain('size: A4 landscape');
    expect(html).toContain('Times New Roman');
    expect(html).toMatch(/<tr class="total">[\s\S]*<\/tr><\/tbody>/);
    expect(html).toContain('(5)');
  });

  it('Excel giữ mã KH dạng chữ và có hàng TỔNG CỘNG cuối', () => {
    const wb = XLSX.read(buildDebtReportWorkbook(sections), { type: 'array' });
    const data = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
    expect(data[2][1]).toBe('003');
    expect(data[data.length - 1][0]).toBe('TỔNG CỘNG');
    expect(data[data.length - 1][5]).toBe(300);
  });
});

describe('assertDebtReportRows', () => {
  it('nhận dữ liệu đúng khuôn, từ chối dữ liệu hỏng kèm tên kỳ', () => {
    const ok = [row('1', 'A', 2, 10)];
    expect(assertDebtReportRows(ok, '2026-11-30')).toBe(ok);
    expect(() => assertDebtReportRows({}, '2026-11-30')).toThrow(/2026-11-30/);
    expect(() => assertDebtReportRows([{ ...ok[0], cicGroup: 7 }], 'k')).toThrow();
    expect(() => assertDebtReportRows([{ ...ok[0], totalDebt: '10' }], 'k')).toThrow();
  });
});
