import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import type { DisbursementRow } from '../../../types/disbursementReport';
import { parseDisbursementWorkbook } from '../parseWorkbook';
import {
  buildDisbursementTable, buildOfficerTable, disbursementTotals, fillMissingOfficers, filterDisbursementRows, NO_OFFICER,
  summarizeByOfficer, type DisbursementFilter,
} from '../summary';
import { assertDisbursementRows } from '../validate';
import { buildOfficerNames, officerName } from '../officers';
import { splitChatReportFiles } from '../../reports/splitChatReportFiles';
import { disbursementPeriodLabel } from '../periodLabel';

it('tra được tên cán bộ theo CIF có hoặc không có số 0 đầu, giữ đúng mã khi có trùng', () => {
  const names = buildOfficerNames([
    { code: '000123', name: 'Người A' },
    { code: '000456', name: 'Người B' },
    { code: '00456', name: 'Người C' },
  ]);
  expect(officerName('000123', names)).toBe('Người A');
  expect(officerName('123', names)).toBe('Người A');
  expect(officerName('00456', names)).toBe('Người C');
  expect(officerName('456', names)).toBe('456');
});

const HEADER = [
  'Mã TTKD', 'Tên TTKD', 'Mã khách hàng', 'Loại khách hàng', 'CIF_NO_OLD', 'Tên khách hàng', 'MJPRD_CODE', 'Mã sản phẩm',
  'Tên sản phẩm', 'Số Tài khoản', 'ACCT_OLD', 'DUDAU', 'CREDIT', 'DEBIT', 'DUCUOI', 'Loại tiền', 'Ngày mở', 'Ngày đáo hạn',
  'Tài khoản kế toán', 'MACDM', 'KVCC_01', 'Hạn mức', 'UDF_PURPOSE_DESC', 'TDCN_TDDN', 'Ghi chú', 'MANV_QLTK',
];

/** [mã KH, tên, DUDAU, CREDIT, DEBIT, DUCUOI, ngày mở (số Excel), mã CB]. */
type Line = [string, string, number, number, number, number, number, string];

function workbook(lines: Line[], header = HEADER): ArrayBuffer {
  const body = lines.map(([code, name, dau, cr, de, cuoi, open, nv]) => [
    '2002', 'PGD', code, 'I', '', name, 'PersonalLoan', 'PL016', 'SP', '1', '1', dau, cr, de, cuoi, '00', open, open + 180,
    '002111001', '', '', 3_000_000_000, 'BS VLD', 'TDCN CV BO SUNG VLD', 'GNN-01', nv,
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header, ...body]), 'TUNGNT12002_2002_LN_LN003 _0002');
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
}

// 46337 = 11/11/2026, 46348 = 22/11/2026, 46108 = 26/03/2026.
const LINES: Line[] = [
  ['005260923', 'TRAN ANH DUNG', 1_500, 0, 0, 1_500, 46108, '005331002'],
  ['003047209', 'PHAM NGOC CANH', 0, 150, 0, 150, 46337, '005331002'],
  ['003047209', 'PHAM NGOC CANH', 0, 50, 0, 50, 46348, '005331002'],
  ['003173756', 'HUỲNH THỊ LINH ĐA', 215, 0, 215, 0, 46108, ''],
  ['003194799', 'TRAN PHU HAI', 1_000, 0, 100, 900, 46108, '005218997'],
];

describe('parseDisbursementWorkbook', () => {
  it('nhận CSV LN003 trong Felix, giữ CIF và dùng ngày báo cáo khi chỉ có thu nợ', async () => {
    const file = new File([
      '\uFEFFMã khách hàng,Tên khách hàng,DUDAU,CREDIT,DEBIT,DUCUOI,Ngày mở,MANV_QLTK\n="000123",Khách mẫu,1000,0,250,750,11/11/2026,="000456"',
    ], 'TUNGNT12002_2002_LN_LN003 _0002_20261209_10122026110900.csv');
    const batch = await splitChatReportFiles([file, new File(['SODUQUYDOI\n1000'], 'du-no.csv')]);
    expect(batch.kqkd.map(({ name }) => name)).toEqual(['du-no.csv']);
    expect(batch.disbursements).toMatchObject([{ period: '2026-12-09', rows: [{ customerCode: '000123', officerCode: '000456', collected: 250 }] }]);
    expect(disbursementPeriodLabel(batch.disbursements[0].period)).toBe('09/12/2026');
    expect(disbursementTotals(batch.disbursements[0].rows)).toMatchObject({ openingBalance: 1000, disbursed: 0, collected: 250, closingBalance: 750 });
  });
  it('đọc các cột tô vàng theo tên; kỳ là tháng mở của các khoản giải ngân', () => {
    const r = parseDisbursementWorkbook(workbook(LINES), 'thu no - giai ngan.xlsx');
    expect(r.period).toBe('2026-11-30');
    expect(r.rows).toHaveLength(5);
    expect(r.rows[1]).toEqual({
      customerCode: '003047209', customerName: 'PHAM NGOC CANH', openingBalance: 0, disbursed: 150, collected: 0,
      closingBalance: 150, openDate: '2026-11-11', dueDate: '2027-05-10', limit: 3_000_000_000,
      loanType: 'TDCN CV BO SUNG VLD', officerCode: '005331002',
    });
  });

  it('không có khoản giải ngân thì báo không xác định được kỳ', () => {
    expect(() => parseDisbursementWorkbook(workbook([LINES[0]]), 'a.xlsx')).toThrow(/không xác định được kỳ.*a\.xlsx/i);
  });

  it('file khác khuôn thì báo rõ tên file', () => {
    expect(() => parseDisbursementWorkbook(workbook(LINES, ['A', 'B']), 'sai.xlsx')).toThrow(/sai\.xlsx.*không phải báo cáo thu nợ/);
  });
});

const NAMES = { '005331002': 'NGUYỄN CHÍ CƯỜNG' };
const pick = (filter: DisbursementFilter, query = '', officer: string | null = null) =>
  filterDisbursementRows(rows(), { filter, query, officer, names: {} });
const rows = (): DisbursementRow[] => parseDisbursementWorkbook(workbook(LINES), 'f.xlsx').rows;

describe('tổng hợp', () => {
  it('cộng đầu kỳ, giải ngân, thu nợ, cuối kỳ; đếm KH, khoản giải ngân, khoản tất toán', () => {
    const t = disbursementTotals(rows());
    expect(t).toEqual({
      openingBalance: 2_715, disbursed: 200, collected: 315, closingBalance: 2_600,
      customers: 4, disbursedLoans: 2, settledLoans: 1,
    });
    expect(t.openingBalance + t.disbursed - t.collected).toBe(t.closingBalance);
  });

  it('lọc giải ngân / thu nợ / tất toán và tìm không dấu', () => {
    expect(pick('disbursed').map(r => r.disbursed)).toEqual([150, 50]);
    expect(pick('collected').map(r => r.customerCode)).toEqual(['003173756', '003194799']);
    expect(pick('settled').map(r => r.customerCode)).toEqual(['003173756']);
    expect(pick('all', 'linh da')).toHaveLength(1);
  });

  it('lọc theo cán bộ quản lý, có mục chưa gán', () => {
    expect(pick('all', '', '005218997').map(r => r.customerCode)).toEqual(['003194799']);
    expect(pick('disbursed', '', '005331002')).toHaveLength(2);
    expect(pick('all', '', NO_OFFICER).map(r => r.customerCode)).toEqual(['003173756']);
  });

  it('khoản thiếu mã cán bộ: gán theo khách hàng khi chỉ một cán bộ; nhiều cán bộ thì để trống', () => {
    const base = rows();
    const extra = [
      { ...base[4], officerCode: '', disbursed: 70 },
      { ...base[0], customerCode: '009', officerCode: '005331002' },
      { ...base[0], customerCode: '009', officerCode: '005218997' },
      { ...base[0], customerCode: '009', officerCode: '' },
    ];
    const filled = fillMissingOfficers([...base, ...extra]);
    expect(filled[5]).toMatchObject({ customerCode: '003194799', officerCode: '005218997' });
    expect(filled[8].officerCode).toBe('');
    expect(filled[3].officerCode).toBe('');
    expect(buildDisbursementTable([filled[5]], NAMES).rows[0][10]).toBe('005218997');
    expect(buildDisbursementTable([filled[1]], NAMES).rows[0][10]).toBe('NGUYỄN CHÍ CƯỜNG');
  });

  it('theo cán bộ quản lý: chưa gán xếp cuối, có tăng/giảm và hàng TỔNG CỘNG', () => {
    const list = summarizeByOfficer(rows());
    expect(list.map(s => [s.officerCode, s.customers, s.closingBalance])).toEqual([
      ['005331002', 2, 1_700],
      ['005218997', 1, 900],
      [NO_OFFICER, 1, 0],
    ]);
    const t = buildOfficerTable(list, disbursementTotals(rows()), NAMES);
    expect(t.rows[0]).toEqual(['NGUYỄN CHÍ CƯỜNG', 2, 2, 0, 1_500, 200, 0, 1_700, 200]);
    expect(t.rows[2][0]).toBe(NO_OFFICER);
    expect(t.totals).toEqual([null, 4, 2, 1, 2_715, 200, 315, 2_600, -115]);
  });

  it('theo cán bộ: KH có khoản vay ở hai cán bộ chỉ đếm một lần ở dòng TỔNG CỘNG', () => {
    const base = rows();
    const shared = base.map((r, i) => (i === 0 ? { ...r, customerCode: base[1].customerCode, officerCode: '005218997' } : r));
    const list = summarizeByOfficer(shared);
    expect(list.reduce((a, s) => a + s.customers, 0)).toBeGreaterThan(3);
    expect(buildOfficerTable(list, disbursementTotals(shared)).totals[1]).toBe(3);
  });

  it('bảng danh sách: không cộng hạn mức; cột cán bộ hiện tên, mã chưa có tên thì hiện mã', () => {
    const t = buildDisbursementTable(rows(), NAMES);
    expect(t.rows[1][10]).toBe('NGUYỄN CHÍ CƯỜNG');
    expect(buildDisbursementTable([{ ...rows()[1], officerCode: '009999999' }], NAMES).rows[0][10]).toBe('009999999');
    expect(filterDisbursementRows(rows(), { filter: 'all', query: 'chi cuong', officer: null, names: NAMES })).toHaveLength(3);
    expect(filterDisbursementRows(rows(), { filter: 'all', query: '005331002', officer: null, names: NAMES })).toHaveLength(3);
    expect(filterDisbursementRows(
      [{ ...rows()[1], customerCode: 'CIF3047209' }],
      { filter: 'all', query: 'cif3047209', officer: null, names: NAMES },
    )).toHaveLength(1);
    expect(t.totals).toEqual([null, null, null, 2_715, 200, 315, 2_600, null, null, null, null]);
  });
});

describe('assertDisbursementRows', () => {
  it('nhận đúng khuôn, từ chối sai khuôn', () => {
    expect(assertDisbursementRows(rows(), '2026-11-30')).toHaveLength(5);
    expect(() => assertDisbursementRows([{ customerCode: 1 }], '2026-11-30')).toThrow(/2026-11-30/);
  });
});
