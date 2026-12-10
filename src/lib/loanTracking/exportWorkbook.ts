import type { LoanTrackingRow } from '../../types/loanTracking';
import { buildMultiSheetXlsx, type XlsxCell, type XlsxStyle } from '../xlsxWriter';
import { ST, ST_TOTAL } from '../reports/sheetStyles';
import { dateBucket, displayLoanTrackingCode, type DateBucket } from './management';

export type ManagedLoanRow = LoanTrackingRow & { officerCode: string; officerName: string };

export const loanDateLabel = (iso: string | null) => iso ? iso.split('-').reverse().join('/') : '—';

export const LOAN_HEADERS = [
  'Đơn vị', 'Số tài khoản', 'Mã KH', 'Khách hàng', 'Cán bộ quản lý',
  'Dư nợ quy đổi', 'Lãi suất', 'Ngày đáo hạn', 'Ngày điều chỉnh lãi', 'Ngày đến hạn kỳ sau',
  'Số giấy nhận nợ',
];

const colors: Record<DateBucket, string> = { due: 'FECACA', five: 'FED7AA', fifteen: 'FEF3C7', thirty: 'DBEAFE' };
const percent: XlsxStyle = { ...ST.money, numFmt: '0.00##%' };
const numeric = (value: number | null, style = ST.money): XlsxCell =>
  value === null ? { value: '', style } : { value, numeric: true, style };
const cell = (value: string, style = ST.left): XlsxCell => ({ value, style });
const header = (titles: string[]) => titles.map(title => cell(title, ST.headerCenter));

export function maturityDateCell(value: string | null, today: string, highlight = true) {
  const tone = highlight ? dateBucket(value, today) : null;
  return cell(value ? loanDateLabel(value) : '', tone ? { ...ST.center, fill: colors[tone] } : ST.center);
}

export function summarizeLoansByOfficer(rows: readonly ManagedLoanRow[]) {
  const grouped = new Map<string, { code: string; name: string; count: number; convertedBalance: number }>();
  for (const row of rows) {
    const code = row.officerCode;
    const total = grouped.get(code) ?? { code, name: row.officerName || code, count: 0, convertedBalance: 0 };
    total.count += 1;
    total.convertedBalance += row.convertedBalance ?? 0;
    grouped.set(code, total);
  }
  return [...grouped.values()].sort((a, b) => a.name.localeCompare(b.name, 'vi') || a.code.localeCompare(b.code));
}

export function buildLoanTrackingWorkbook(rows: readonly ManagedLoanRow[], today: string) {
  const groups = summarizeLoansByOfficer(rows);
  const convertedBalance = groups.reduce((sum, group) => sum + group.convertedBalance, 0);
  return buildMultiSheetXlsx([
    {
      name: 'Khoản vay',
      colWidths: [12, 22, 16, 34, 27, 19, 12, 16, 18, 18, 27],
      rowHeights: { 1: 32 },
      merges: [`A${rows.length + 2}:E${rows.length + 2}`],
      rows: [
        header(LOAN_HEADERS),
        ...rows.map(r => [
          cell(r.unitCode), cell(displayLoanTrackingCode(r.account, 'account')), cell(displayLoanTrackingCode(r.customerCode, 'cif')),
          cell(r.customerName), cell(r.officerName || r.officerCode),
          numeric(r.convertedBalance), numeric(r.rate === null ? null : r.rate / 100, percent),
          maturityDateCell(r.maturity, today), maturityDateCell(r.nextRateDate, today), maturityDateCell(r.nextDueDate, today),
          cell(r.kunn?.number ?? ''),
        ]),
        [
          cell('TỔNG CỘNG', ST_TOTAL.label), ...Array.from({ length: 4 }, () => cell('', ST_TOTAL.blank)),
          numeric(convertedBalance, ST_TOTAL.money),
          ...Array.from({ length: 5 }, () => cell('', ST_TOTAL.blank)),
        ],
      ],
    },
    {
      name: 'Theo cán bộ',
      colWidths: [30, 14, 20],
      rowHeights: { 1: 32 },
      rows: [
        header(['Cán bộ quản lý', 'Số khoản vay', 'Dư nợ quy đổi']),
        ...groups.map(r => [cell(r.name), numeric(r.count), numeric(r.convertedBalance)]),
        [cell('TỔNG CỘNG', ST_TOTAL.label), numeric(rows.length, ST_TOTAL.money), numeric(convertedBalance, ST_TOTAL.money)],
      ],
    },
  ]);
}
