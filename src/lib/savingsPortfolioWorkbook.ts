import { depositLabels } from './depositMovement';
import { buildMultiSheetXlsx } from './xlsxWriter';
import { headerRow, moneyCell, numCell, ST, textCell, totalRow } from './reports/sheetStyles';
import { currentSavingsBalance, summarizeSavingsByOfficer, type SavingsReportRow } from './savingsPortfolioReport';
import { maturityDateCell } from './loanTracking/exportWorkbook';

const percent = { ...ST.money, numFmt: '0.00##%' };
const date = (iso: string | null) => textCell(iso?.split('-').reverse().join('/'), ST.center);

export function buildSavingsPortfolioWorkbook(rows: readonly SavingsReportRow[], today: string) {
  const balance = rows.reduce((sum, row) => sum + currentSavingsBalance(row), 0);
  const groups = summarizeSavingsByOfficer(rows);
  return buildMultiSheetXlsx([
    {
      name: 'Sổ tiết kiệm',
      colWidths: [24, 24, 15, 34, 16, 30, 17, 17, 14, 21, 16],
      rowHeights: { 1: 32 },
      merges: [`A${rows.length + 2}:I${rows.length + 2}`],
      rows: [
        headerRow(['Số sổ / Số tài khoản', 'Số TCBS', 'CIF KH', 'Khách hàng', 'Mã CBQL', 'Cán bộ quản lý',
          'Ngày mở', 'Ngày đáo hạn', 'Lãi suất', 'Số tiền (VNĐ)', 'Trạng thái']),
        ...rows.map(row => [
          textCell(row.number), textCell(row.coreNumber), textCell(row.cif), textCell(row.customerName),
          textCell(row.officerCode), textCell(row.officerName), date(row.openDate),
          maturityDateCell(row.maturityDate, today, !row.manualBook?.IsClosed),
          numCell(row.rate === null ? null : row.rate / 100, percent), moneyCell(row.balanceVnd),
          textCell(row.manualBook?.IsClosed ? 'Đã tất toán' : row.depositKind ? depositLabels[row.depositKind] : ''),
        ]),
        totalRow(11, { 9: balance }),
      ],
    },
    {
      name: 'Theo cán bộ',
      colWidths: [17, 32, 15, 24],
      rowHeights: { 1: 32 },
      merges: [`A${groups.length + 2}:B${groups.length + 2}`],
      rows: [
        headerRow(['Mã CBQL', 'Cán bộ quản lý', 'Số dòng', 'Số dư còn hiệu lực (VNĐ)']),
        ...groups.map(group => [textCell(group.code), textCell(group.name), numCell(group.count), moneyCell(group.balance)]),
        totalRow(4, { 2: rows.length, 3: balance }),
      ],
    },
  ]);
}
