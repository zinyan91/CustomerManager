import * as XLSX from 'xlsx';
import type { DebtReport, DebtReportRow } from '../../types/debtReport';

/** Tiêu đề cột trong file gốc, đã bỏ dấu và ký tự lạ. File tháng 10 và tháng 11 xếp cột khác nhau nên tìm theo tên. */
const HEADERS = {
  code: 'MA KH',
  name: 'TEN KH',
  selfGroup: 'NHOM NO TU PHAN LOAI',
  cicGroup: 'NHOM NO THAM CHIEU CIC',
  totalDebt: 'TONG DU NO NOI BANG',
  provisionThisMonth: 'TONG TLDP CU THE PHAI TRICH THANG NAY',
  provisionLastMonth: 'TONG TLDP DA TRICH THANG TRUOC',
  provisionDelta: 'HOAN BO SUNG',
  higherGroupLender: 'TEN TCTD CO NHOM NO CAO HON',
  period: 'KY TU PHAN LOAI NO',
} as const;

type HeaderKey = keyof typeof HEADERS;

const REQUIRED: HeaderKey[] = ['code', 'name', 'cicGroup', 'totalDebt'];

const EXCEL_EPOCH_UTC = Date.UTC(1899, 11, 30);
const DAY_MS = 86_400_000;

/** "NHÓM NỢ THAM CHIẾU CIC " → "NHOM NO THAM CHIEU CIC". */
export function normalizeHeader(raw: unknown): string {
  return String(raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Số ngày kiểu Excel (46326) → "2026-10-31". */
export function excelSerialToIso(serial: number): string {
  const d = new Date(EXCEL_EPOCH_UTC + Math.round(serial) * DAY_MS);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

export function lastDayOfMonthIso(year: number, month: number): string {
  const day = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function validIsoDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() + 1 !== month || d.getUTCDate() !== day) return null;
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
}

/** Ô ngày: số kiểu Excel, "dd/mm/yyyy" hoặc "yyyy-mm-dd"; trống, 0 hoặc ngày lịch không tồn tại là null. */
export function toIsoDate(v: unknown): string | null {
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
    const d = new Date(EXCEL_EPOCH_UTC + Math.round(v) * DAY_MS);
    if (!Number.isFinite(d.getTime())) return null;
    return validIsoDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  const s = String(v ?? '').trim();
  const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (dmy) return validIsoDate(Number(dmy[3]), Number(dmy[2]), Number(dmy[1]));
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (ymd) return validIsoDate(Number(ymd[1]), Number(ymd[2]), Number(ymd[3]));
  return null;
}

/** Số tiền: ô trống là 0; chuỗi "1,234,567" vẫn đọc được. Không dùng `||` vì 0 là giá trị hợp lệ. */
export function toAmount(v: unknown): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const s = String(v ?? '').replace(/[,\s]/g, '');
  if (s === '') return 0;
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

function toGroup(v: unknown): number | null {
  const s = String(v ?? '').trim();
  if (s === '') return null;
  const n = Number(s);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
}

/** Tên sheet kiểu "…_2026113": năm + tháng + một chữ số thứ tự. */
function periodFromSheetName(name: string): string | null {
  const m = /(20\d{2})(0[1-9]|1[0-2])\d$/.exec(name.trim());
  return m ? lastDayOfMonthIso(Number(m[1]), Number(m[2])) : null;
}

function mostCommon(values: string[]): string | null {
  const count = new Map<string, number>();
  for (const v of values) count.set(v, (count.get(v) ?? 0) + 1);
  let best: string | null = null;
  let bestCount = 0;
  for (const [v, c] of count) {
    if (c > bestCount) {
      best = v;
      bestCount = c;
    }
  }
  return best;
}

function findHeaderRow(rows: unknown[][]): number {
  const limit = Math.min(rows.length, 15);
  for (let i = 0; i < limit; i++) {
    if (rows[i].some(c => normalizeHeader(c) === HEADERS.code)) return i;
  }
  return -1;
}

const unwrapCellText = (v: unknown) => String(v ?? '').trim().replace(/^="([^"]*)"$/, '$1').trim();

/** Đọc sheet đầu tiên của file báo cáo nợ. Ném lỗi có nội dung dễ hiểu nếu file không đúng khuôn. */
export function parseDebtReportWorkbook(buffer: ArrayBuffer, fileName: string): DebtReport {
  const workbook = XLSX.read(buffer, { type: 'array', cellNF: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error(`Tệp "${fileName}" không có sheet nào.`);
  const sheet = workbook.Sheets[sheetName];
  const range = XLSX.utils.decode_range(sheet['!ref'] ?? 'A1');
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, range, raw: true, defval: '', blankrows: true });

  const headerIndex = findHeaderRow(rows);
  if (headerIndex < 0) throw new Error(`Tệp "${fileName}" không có cột "MA KH" — không phải báo cáo nợ nhóm.`);
  const header = rows[headerIndex].map(normalizeHeader);
  const col = {} as Record<HeaderKey, number>;
  for (const key of Object.keys(HEADERS) as HeaderKey[]) col[key] = header.indexOf(HEADERS[key]);
  const missing = REQUIRED.filter(k => col[k] < 0);
  if (missing.length > 0) {
    throw new Error(`Tệp "${fileName}" thiếu cột: ${missing.map(k => HEADERS[k]).join(', ')}.`);
  }

  const cell = (r: unknown[], key: HeaderKey): unknown => (col[key] < 0 ? '' : r[col[key]]);
  const result: DebtReportRow[] = [];
  for (let i = headerIndex + 1; i < rows.length; i++) {
    const r = rows[i];
    const codeCell = sheet[XLSX.utils.encode_cell({ r: range.s.r + i, c: range.s.c + col.code })];
    const code = unwrapCellText(codeCell?.w ?? cell(r, 'code'));
    if (code === '') continue;
    result.push({
      customerCode: code,
      customerName: unwrapCellText(cell(r, 'name')),
      selfGroup: toGroup(cell(r, 'selfGroup')),
      cicGroup: toGroup(cell(r, 'cicGroup')),
      totalDebt: toAmount(cell(r, 'totalDebt')),
      provisionThisMonth: toAmount(cell(r, 'provisionThisMonth')),
      provisionLastMonth: toAmount(cell(r, 'provisionLastMonth')),
      provisionDelta: toAmount(cell(r, 'provisionDelta')),
      higherGroupLender: String(cell(r, 'higherGroupLender') ?? '').trim(),
      period: toIsoDate(cell(r, 'period')),
    });
  }
  if (result.length === 0) throw new Error(`Tệp "${fileName}" không có dòng khách hàng nào.`);

  const period = mostCommon(result.map(r => r.period).filter((p): p is string => p !== null))
    ?? periodFromSheetName(sheetName);
  if (!period) throw new Error(`Không xác định được kỳ báo cáo của tệp "${fileName}" (cột "KỲ TỰ PHÂN LOẠI NỢ" trống).`);

  return { period, fileName, rows: result };
}

