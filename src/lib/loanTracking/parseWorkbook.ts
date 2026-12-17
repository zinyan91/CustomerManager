import { readReportWorkbook } from '../reports/readReportWorkbook';
import * as XLSX from 'xlsx';
import type { LoanTrackingRow } from '../../types/loanTracking';
import { normalizeHeader, toIsoDate } from '../debtReport/parseWorkbook';

const HEADERS = {
  unitCode: 'Mã đơn vị',
  customerCode: 'Mã khách hàng',
  customerName: 'Tên khách hàng',
  account: 'Số Tài khoản',
  rate: 'Lãi suất',
  balance: 'DUCUOITCBS',
  convertedBalance: 'SODUQUYDOI',
  maturity: 'NGAYDHTCBS',
  nextRateDate: 'NEXTRATEDATE',
  nextDueDate: 'NEXTDUEDATE',
} as const;

type Field = keyof typeof HEADERS;

const aliases = new Map([
  ['CIF', HEADERS.customerCode], ['MA KH', HEADERS.customerCode],
  ['KHACH HANG', HEADERS.customerName], ['SO TK', HEADERS.account],
  ['DU NO TCBS', HEADERS.balance], ['DU NO QUY DOI', HEADERS.convertedBalance],
  ['SO DU QUY DOI', HEADERS.convertedBalance], ['NGAY DAO HAN', HEADERS.maturity],
  ['NGAY DIEU CHINH LAI', HEADERS.nextRateDate], ['NGAY DIEU CHINH LAI SUAT', HEADERS.nextRateDate],
  ['NGAY DEN HAN KY SAU', HEADERS.nextDueDate], ['NGAY TRA NO TIEP THEO', HEADERS.nextDueDate],
]);

function loanHeader(value: unknown) {
  const key = normalizeHeader(value);
  return normalizeHeader(aliases.get(key) ?? key);
}

const unwrap = (value: unknown) => String(value ?? '').trim().replace(/^="(.*)"$/, '$1').trim();

function readNumber(value: unknown, label: string): number | null {
  const text = String(value ?? '').trim();
  if (text === '' || text === '-') return null;
  const result = typeof value === 'number' ? value : Number(text.replace(/[,\s]/g, ''));
  if (!Number.isFinite(result)) throw new Error(`${label} không phải số.`);
  return result;
}

function readDate(value: unknown, label: string): string | null {
  const text = String(value ?? '').trim();
  if (text === '' || text === '-' || text === '0') return null;
  const iso = toIsoDate(typeof value === 'number' ? value : text);
  const date = iso ? new Date(`${iso}T00:00:00Z`) : null;
  if (!date || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== iso) {
    throw new Error(`${label} không phải ngày hợp lệ.`);
  }
  return iso;
}

export function parseLoanTrackingWorkbook(buffer: ArrayBuffer): LoanTrackingRow[] {
  const rows = tryParseLoanTrackingWorkbook(buffer, true);
  if (!rows) throw new Error('Không tìm thấy cột Số Tài khoản trong file.');
  return rows;
}

export function tryParseLoanTrackingWorkbook(buffer: ArrayBuffer, requireAccountOnly = false, csv = false): LoanTrackingRow[] | null {
  const book = csv ? readReportWorkbook(new Uint8Array(buffer), 'data.csv')
    : XLSX.read(buffer, { type: 'array', sheetRows: 10016, cellNF: true });
  const accountHeader = normalizeHeader(HEADERS.account);
  const reportHeaders = Object.values(HEADERS).map(normalizeHeader);
  const matches = (row: unknown[]) => {
    const headers = row.map(loanHeader);
    return headers.includes(accountHeader) && (requireAccountOnly || reportHeaders.every(header => headers.includes(header)));
  };
  const sheet = book.SheetNames.map(name => book.Sheets[name]).find(candidate =>
    XLSX.utils.sheet_to_json<unknown[]>(candidate, { header: 1, range: 'A1:CH15', raw: true })
      .some(matches),
  );
  if (!sheet) return null;

  const range = XLSX.utils.decode_range(sheet['!ref'] ?? 'A1');
  range.s = { r: 0, c: 0 };
  const raw = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, range, raw: true, blankrows: true });
  const headerIndex = raw.findIndex(matches);
  const headers = raw[headerIndex].map(loanHeader);
  const officerIndex = headers.findIndex(h => h === 'UDF QLTK' || h === 'MANV QLTK');
  const paidColumns = headers.flatMap((name, i) => name === 'PAIDDATE' ? [i] : []);
  const columns = new Map<Field, number>();
  for (const [field, label] of Object.entries(HEADERS)) {
    const normalized = normalizeHeader(label);
    const index = headers.indexOf(normalized);
    if (index < 0) throw new Error(`Thiếu cột ${label}.`);
    if (headers.lastIndexOf(normalized) !== index) throw new Error(`Cột ${label} xuất hiện nhiều lần.`);
    columns.set(field as Field, index);
  }
  if (XLSX.utils.decode_range(sheet['!fullref'] ?? sheet['!ref'] ?? 'A1').e.r - headerIndex > 10000) {
    throw new Error('File vượt quá 10.000 dòng dữ liệu.');
  }

  const keys = new Set<string>();
  const rows: LoanTrackingRow[] = [];
  for (let index = headerIndex + 1; index < raw.length; index++) {
    const cells = raw[index];
    if (!cells.some(value => String(value ?? '').trim() !== '')) continue;
    const value = (field: Field) => cells[columns.get(field)!];
    const cell = (field: Field) => sheet[XLSX.utils.encode_cell({ r: index, c: columns.get(field)! })];
    const code = (field: Field) => unwrap(cell(field)?.w ?? value(field));
    try {
      const unitCode = code('unitCode');
      const customerCode = code('customerCode');
      const account = code('account');
      if (!unitCode || !customerCode || !account) throw new Error('Thiếu mã đơn vị, mã khách hàng hoặc số tài khoản.');
      const key = JSON.stringify([unitCode, account]);
      if (keys.has(key)) throw new Error('Trùng số tài khoản trong cùng đơn vị.');
      keys.add(key);
      const rate = readNumber(value('rate'), HEADERS.rate);
      const paidDates = new Set(paidColumns.map(i => readDate(cells[i], 'PAIDDATE')).filter(Boolean));
      if (paidDates.size > 1) throw new Error('Hai cột PAIDDATE không khớp.');
      const amount = (key: string) => readNumber(cells[headers.indexOf(normalizeHeader(key))], key);
      const sourceOfficerCode = unwrap(cells[officerIndex]);
      rows.push({
        ...(sourceOfficerCode ? { sourceOfficerCode } : {}),
        ...(paidColumns.length ? {
          paidDate: [...paidDates][0] ?? null, overdueInterest: amount('LAIQUAHAN'),
          nextPrincipal: amount('NEXT_LNCAPITALAMT'), nextInterest: amount('NEXT_LNINTERESTAMT'),
        } : {}),
        unitCode, customerCode, account,
        customerName: unwrap(value('customerName')),
        rate: rate !== null && /%$/.test(cell('rate')?.w ?? '') ? rate * 100 : rate,
        balance: readNumber(value('balance'), HEADERS.balance),
        convertedBalance: readNumber(value('convertedBalance'), HEADERS.convertedBalance),
        maturity: readDate(value('maturity'), HEADERS.maturity),
        nextRateDate: readDate(value('nextRateDate'), HEADERS.nextRateDate),
        nextDueDate: readDate(value('nextDueDate'), HEADERS.nextDueDate),
      });
    } catch (error) {
      throw new Error(`Dòng ${index + 1}: ${(error as Error).message}`);
    }
  }
  if (!rows.length) throw new Error('File không có khoản vay.');
  return rows;
}
