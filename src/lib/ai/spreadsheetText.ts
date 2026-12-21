import { portfolioSheetText } from './portfolioSheetText';
import type { AiAttachment } from '../../types/ai';

/** Tổng số ký tự bảng tính đưa cho AI mỗi tệp: đủ cho một bộ báo cáo tài chính, không làm tràn giới hạn của mô hình. */
export const MAX_SHEET_CHARS = 60_000;

export const SPREADSHEET_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export const isSpreadsheetFile = (file: { name: string }): boolean => /\.(xlsx|xlsm|xls|csv)$/i.test(file.name);

export interface SheetText {
  text: string;
  truncated: boolean;
  sheetCount: number;
}

function sampleSheet(csv: string, limit: number) {
  if (csv.length <= limit) return csv;
  const gap = '\n[… trích mẫu …]\n';
  if (limit <= gap.length) return csv.slice(0, limit);
  const available = limit - gap.length;
  const head = Math.ceil(available * 0.65);
  const end = csv.length - (available - head);
  const firstBreak = csv.lastIndexOf('\n', head);
  const lastBreak = csv.indexOf('\n', end);
  return csv.slice(0, firstBreak > 0 ? firstBreak : head) + gap + csv.slice(lastBreak < 0 ? end : lastBreak + 1);
}

export async function spreadsheetToText(buffer: ArrayBuffer, maxChars = MAX_SHEET_CHARS, filename = ''): Promise<SheetText> {
  const { readReportWorkbook } = await import('../reports/readReportWorkbook');
  const { utils } = await import('xlsx');
  const workbook = readReportWorkbook(new Uint8Array(buffer), filename);
  const sheets = workbook.SheetNames.flatMap(name => {
    const sheet = workbook.Sheets[name];
    const grouped = name === 'Chi_Tiet_KUNN_TSBD' ? undefined : portfolioSheetText(sheet, utils);
    const csv = grouped ?? utils.sheet_to_csv(sheet, { blankrows: false }).trim();
    return csv ? [{ header: `### Sheet "${name}"\n`, csv, limit: 0 }] : [];
  });
  if (!sheets.length) throw new Error('Tệp bảng tính không có dữ liệu.');
  let room = maxChars + 2 - sheets.reduce((n, sheet) => n + sheet.header.length + 2, 0);
  const shortestFirst = [...sheets].sort((a, b) => a.csv.length - b.csv.length);
  shortestFirst.forEach((sheet, index) => {
    sheet.limit = Math.max(0, Math.min(sheet.csv.length, Math.floor(room / (sheets.length - index))));
    room -= sheet.limit;
  });
  const text = sheets.map(s => s.header + sampleSheet(s.csv, s.limit)).join('\n\n');
  return {
    text: text.slice(0, maxChars),
    truncated: sheets.some(s => s.limit < s.csv.length),
    sheetCount: sheets.length,
  };
}

export async function fileToSpreadsheetAttachment(file: File): Promise<AiAttachment> {
  let sheet: SheetText;
  try {
    sheet = await spreadsheetToText(await file.arrayBuffer(), MAX_SHEET_CHARS, file.name);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(`Không đọc được bảng tính "${file.name}": ${reason}`);
  }
  const note = sheet.truncated ? `\n\n(Đã cắt bớt dữ liệu của bảng tính có ${sheet.sheetCount} sheet chứa dữ liệu. Chỉ dùng các dòng được cung cấp, không suy tổng từ mẫu.)` : '';
  return {
    id: `sheet_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: file.name,
    mimeType: SPREADSHEET_MIME,
    size: file.size,
    base64Data: '',
    textData: sheet.text + note,
  };
}
