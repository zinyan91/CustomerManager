import * as XLSX from 'xlsx';
import type { DisbursementReport, DisbursementRow } from '../../types/disbursementReport';
import { lastDayOfMonthIso, normalizeHeader, toAmount, toIsoDate } from '../debtReport/parseWorkbook';
import { readReportWorkbook } from '../reports/readReportWorkbook';
import { readImportDate } from '../businessResult/importFiles';

/** Tiêu đề cột trong file gốc (đã bỏ dấu); tìm theo tên, không theo vị trí. */
const HEADERS = {
  code: 'MA KHACH HANG',
  name: 'TEN KHACH HANG',
  openingBalance: 'DUDAU',
  disbursed: 'CREDIT',
  collected: 'DEBIT',
  closingBalance: 'DUCUOI',
  openDate: 'NGAY MO',
  dueDate: 'NGAY DAO HAN',
  limit: 'HAN MUC',
  loanType: 'TDCN TDDN',
  officerCode: 'MANV QLTK',
} as const;

type HeaderKey = keyof typeof HEADERS;

const REQUIRED: HeaderKey[] = ['code', 'name', 'openingBalance', 'disbursed', 'collected', 'closingBalance', 'openDate'];

function findHeaderRow(rows: unknown[][]): number {
  const limit = Math.min(rows.length, 15);
  for (let i = 0; i < limit; i++) {
    const cells = rows[i].map(normalizeHeader);
    if (cells.includes(HEADERS.code) && cells.includes(HEADERS.closingBalance)) return i;
  }
  return -1;
}

/**
 * File không ghi kỳ: lấy tháng mở của các khoản giải ngân trong kỳ (CREDIT > 0), tháng xuất hiện nhiều nhất.
 * Không có khoản giải ngân nào thì không đoán.
 */
function inferPeriod(rows: DisbursementRow[]): string | null {
  const count = new Map<string, number>();
  for (const r of rows) {
    if (r.disbursed > 0 && r.openDate) {
      const month = r.openDate.slice(0, 7);
      count.set(month, (count.get(month) ?? 0) + 1);
    }
  }
  let best: string | null = null;
  let bestCount = 0;
  for (const [m, c] of count) {
    if (c > bestCount) {
      best = m;
      bestCount = c;
    }
  }
  return best ? lastDayOfMonthIso(Number(best.slice(0, 4)), Number(best.slice(5, 7))) : null;
}

/** Đọc sheet đầu tiên của file thu nợ – giải ngân. Ném lỗi dễ hiểu nếu file không đúng khuôn. */
export function parseDisbursementWorkbook(buffer: ArrayBuffer, fileName: string): DisbursementReport {
  const report = tryParseDisbursementWorkbook(buffer, fileName);
  if (!report) throw new Error(`Tệp "${fileName}" không có cột "Mã khách hàng" và "DUCUOI" — không phải báo cáo thu nợ giải ngân.`);
  return report;
}

export function tryParseDisbursementWorkbook(buffer: ArrayBuffer, fileName: string): DisbursementReport | null {
  const workbook = readReportWorkbook(new Uint8Array(buffer), fileName);
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error(`Tệp "${fileName}" không có sheet nào.`);
  const rows = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], { header: 1, raw: true, defval: '' });

  const headerIndex = findHeaderRow(rows);
  if (headerIndex < 0) return null;
  const header = rows[headerIndex].map(normalizeHeader);
  const col = {} as Record<HeaderKey, number>;
  for (const key of Object.keys(HEADERS) as HeaderKey[]) col[key] = header.indexOf(HEADERS[key]);
  const missing = REQUIRED.filter(k => col[k] < 0);
  if (missing.length > 0) throw new Error(`Tệp "${fileName}" thiếu cột: ${missing.map(k => HEADERS[k]).join(', ')}.`);

  const cell = (r: unknown[], key: HeaderKey): unknown => (col[key] < 0 ? '' : r[col[key]]);
  const text = (r: unknown[], key: HeaderKey) => String(cell(r, key) ?? '').trim().replace(/^="([^"]*)"$/, '$1');
  const result: DisbursementRow[] = [];
  for (const r of rows.slice(headerIndex + 1)) {
    const code = text(r, 'code');
    if (code === '') continue;
    result.push({
      customerCode: code,
      customerName: text(r, 'name'),
      openingBalance: toAmount(cell(r, 'openingBalance')),
      disbursed: toAmount(cell(r, 'disbursed')),
      collected: toAmount(cell(r, 'collected')),
      closingBalance: toAmount(cell(r, 'closingBalance')),
      openDate: toIsoDate(cell(r, 'openDate')),
      dueDate: toIsoDate(cell(r, 'dueDate')),
      limit: toAmount(cell(r, 'limit')),
      loanType: text(r, 'loanType'),
      officerCode: text(r, 'officerCode'),
    });
  }
  if (result.length === 0) throw new Error(`Tệp "${fileName}" không có dòng khoản vay nào.`);

  const encodedDay = /(?:^|_)LN003\s*_\d+_(20\d{6})(?=_|\.)/i.exec(fileName)?.[1];
  const reportDay = encodedDay ? readImportDate(encodedDay) : null;
  const period = reportDay ?? inferPeriod(result);
  if (!period) {
    throw new Error(`Không xác định được kỳ của tệp "${fileName}": không có khoản giải ngân nào trong kỳ (cột CREDIT).`);
  }
  return { period, fileName, rows: result };
}
