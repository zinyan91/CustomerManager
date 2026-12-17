import type { DepartmentDebtImport, DepositAccountInput } from '../../types/businessResult';
import { readReportWorkbook } from '../reports/readReportWorkbook';
import * as XLSX from 'xlsx';
import { normalizeHeader, toIsoDate } from '../debtReport/parseWorkbook';
import { normalizeCif } from '../loanTracking/management';
import { isDebitReportCard, readCardReportRow, type CardReportRow } from '../cardReport';

type Event = { id: string; day: string };
export type KqkdImportFile =
  | { kind: 'debt'; day?: string; total: number; rows: DepartmentDebtImport['rows'] }
  | { kind: 'deposit'; total: number; casaAverage: number; day: string; customerCifs?: string[]; accounts?: DepositAccountInput[] }
  | { kind: 'customers'; events: Event[] }
  | { kind: 'cards'; count: number; unknownPlans: string[]; rows: CardReportRow[]; closedCardIds: string[]; closedCount: number };

const termProducts = new Set(['FIXDEP', 'FIXDEPJ']);
export const importDateLabel = (day: string) => day.split('-').reverse().join('/');

export function readImportDate(value: unknown): string | null {
  const compact = /^(20\d{2})(\d{2})(\d{2})$/.exec(String(value ?? '').trim());
  const iso = compact ? compact.slice(1).join('-') : toIsoDate(value);
  if (!iso || !/^20\d{2}-\d{2}-\d{2}$/.test(iso)) return null;
  const day = new Date(`${iso}T00:00:00Z`);
  return Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === iso ? iso : null;
}

function text(value: unknown): string {
  return String(value ?? '').trim().replace(/^="([^"]*)"$/, '$1').trim();
}

function readMoney(value: unknown): number {
  const raw = text(value);
  if (raw === '' || raw === '-') return 0;
  if (!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(raw)) {
    throw new Error('Số dư không hợp lệ.');
  }
  const amount = Number(raw.replaceAll(',', ''));
  if (!Number.isFinite(amount)) throw new Error('Số dư không hợp lệ.');
  return amount;
}

function readDay(value: unknown) {
  const result = readImportDate(typeof value === 'number' ? value : text(value));
  if (!result) throw new Error('Thiếu ngày hoặc ngày không hợp lệ.');
  return result;
}

export function getKqkdKind(headers: string[]) {
  if (headers.includes('PRODUC PLAN') && headers.includes('APPROVED DATE')) return 'cards';
  if (headers.includes('OPENDDATE') && headers.some(h => /^MA KHACH HANG$|^MA KH$|^CIF$/.test(h))) return 'customers';
  if (headers.includes('LOAI SAN PHAM') && headers.includes('SO DU QUY DOI') && headers.includes('NGAY BAO CAO')) return 'deposit';
  if (headers.includes('SODUQUYDOI') || (headers.includes('LAI SUAT') &&
    headers.some(h => ['SO TAI KHOAN', 'SO TK'].includes(h)) &&
    headers.some(h => ['DU NO QUY DOI', 'SO DU QUY DOI'].includes(h)))) return 'debt';
  return null;
}

export function parseKqkdImport(buffer: Uint8Array, name: string, book = readReportWorkbook(buffer, name)): KqkdImportFile {
  const recognized = book.SheetNames.flatMap(sheet => {
    const rows = XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[sheet], { header: 1, raw: true, defval: '', blankrows: true });
    const index = rows.slice(0, 15).findIndex(row => getKqkdKind(row.map(normalizeHeader)));
    return index < 0 ? [] : [{ index, rows, headers: rows[index].map(normalizeHeader) }];
  });
  if (recognized.length !== 1) throw new Error(`${name}: cần đúng một bảng Dư nợ, Huy động, SLKH hoặc Thẻ.`);
  const [{ index, rows, headers }] = recognized;
  const kind = getKqkdKind(headers)!;
  const get = (row: unknown[], ...keys: string[]) => row[headers.findIndex(header => keys.includes(header))];
  let total = 0;
  const debtRows: DepartmentDebtImport['rows'] = [];
  let casaAverage = 0;
  const days = new Set<string>();
  const events: Event[] = [];
  const cardIds = new Set<string>();
  const cardRows: CardReportRow[] = [];
  const closedCardIds = new Set<string>();
  let closedCount = 0;
  const unknownPlans = new Set<string>();
  const accounts = new Map<string, DepositAccountInput>();
  const accountKeys = ['SO TAI KHOAN', 'SO TK', 'STK', 'ACCOUNT', 'ACCT NO', 'SO TAI KHOAN TCBS', 'SO TK TCBS', 'SO TAI KHOAN MOI'];
  const hasAccounts = headers.some(key => accountKeys.includes(key));
  const depositCifs = new Set<string>();
  const hasDepositCifColumn = headers.some(header => ['MA KHACH HANG', 'MA KH', 'CIF'].includes(header));

  rows.slice(index + 1).forEach((row, offset) => {
    if (!row.some(value => text(value))) return;
    try {
      switch (kind) {
        case 'debt': {
          const cutoff = get(row, 'NGAY BAO CAO', 'NGAY CHOT', 'NGAY CHOT SO LIEU');
          if (text(cutoff)) days.add(readDay(cutoff));
          const totalDebt = readMoney(get(row, 'SODUQUYDOI', 'DU NO QUY DOI', 'SO DU QUY DOI'));
          total += totalDebt;
          if (!totalDebt) break;
          const customerCode = normalizeCif(text(get(row, 'MA KHACH HANG', 'MA KH', 'CIF')));
          const officerCode = text(get(row, 'UDF QLTK', 'MANV QLTK'));
          const group = ['NN THAM CHIEU CIC', 'NN VB TU PHAN LOAI', 'NHOMNO KT']
            .map(key => Number(text(get(row, key)))).find(n => Number.isInteger(n) && n >= 1 && n <= 5) ?? 0;
          const loanType = text(get(row, 'TDCN TDDN'));
          debtRows.push({ customerCode, officerCode, group, totalDebt, loanType });
          break;
        }
        case 'deposit': {
          const product = text(get(row, 'LOAI SAN PHAM')).toUpperCase();
          if (!product) throw new Error('Thiếu loại sản phẩm.');
          const balance = readMoney(get(row, 'SO DU QUY DOI'));
          days.add(readDay(get(row, 'NGAY BAO CAO')));
          if (hasDepositCifColumn && product === 'FIXDEP' && balance > 0) {
            const cif = normalizeCif(text(get(row, 'MA KHACH HANG', 'MA KH', 'CIF')));
            if (/^[1-9]\d*$/.test(cif)) depositCifs.add(cif);
            if (hasAccounts) {
              if (!depositCifs.has(cif)) throw new Error('CIF tiền gửi không hợp lệ.');
              const value = get(row, ...accountKeys);
              if (typeof value === 'number' && !Number.isSafeInteger(value)) throw new Error('Số tài khoản bị mất độ chính xác.');
              const account = text(value);
              if (!account || accounts.has(account)) throw new Error('Thiếu hoặc trùng số tài khoản tiền gửi.');
              const core = text(get(row, 'SO TK CORE', 'SO TAI KHOAN CORE', 'CORE ACCOUNT', 'SO TK CU', 'SO TAI KHOAN CU'));
              const interest = text(get(row, 'LAI SUAT', 'LAI SUAT NAM', 'INTEREST RATE')).replace(/%$/, '').replace(',', '.');
              const rate = interest && interest !== '-' ? Number(interest) : null;
              if (rate !== null && !(rate >= 0 && rate <= 100)) throw new Error('Lãi suất tiền gửi không hợp lệ.');
              const date = (...keys: string[]) => {
                const raw = get(row, ...keys);
                return text(raw) && text(raw) !== '-' ? readDay(raw) : null;
              };
              const opened = date('NGAY MO', 'NGAY MO TK', 'NGAY MO TAI KHOAN', 'NGAY GUI', 'OPEN DATE');
              const maturity = date('NGAY DAO HAN', 'NGAY DEN HAN', 'NGAY DH', 'MATURITY DATE');
              if (opened && maturity && opened > maturity) throw new Error('Ngày mở sau ngày đáo hạn.');
              const name = text(get(row, 'TEN KHACH HANG', 'TEN KH', 'HO TEN', 'TEN CHU TAI KHOAN', 'CUSTOMER NAME'));
              accounts.set(account, { cif, ...(name ? { name } : {}), account, core: core || account, balance, rate, opened, maturity });
            }
          }
          total += balance;
          if (!termProducts.has(product)) casaAverage += balance;
          break;
        }
        case 'customers': {
          const id = normalizeCif(text(get(row, 'MA KHACH HANG', 'MA KH', 'CIF')));
          if (!id) throw new Error('Thiếu CIF.');
          events.push({ id, day: readDay(get(row, 'OPENDDATE')) });
          break;
        }
        case 'cards': {
          if (text(get(row, 'DELIVERY METHOD')).toUpperCase() === 'C') {
            closedCount++;
            const id = text(get(row, 'CARD ID'));
            if (/^[A-Za-z0-9_-]{1,15}$/.test(id)) closedCardIds.add(id);
            break;
          }
          const detail = readCardReportRow(key => text(get(row, key)));
          cardRows.push(detail);
          if (isDebitReportCard(detail.plasticCode)) break;
          if (!detail.productName) {
            unknownPlans.add(detail.productPlan || '(trống)');
            break;
          }
          const id = text(get(row, 'CARD ID')) || text(get(row, 'CARD NO'));
          if (!id) throw new Error('Thiếu mã thẻ.');
          cardIds.add(id);
          break;
        }
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`${name}, dòng ${index + offset + 2}: ${detail}`);
    }
  });

  switch (kind) {
    case 'debt':
      if (days.size > 1) throw new Error(name + ': có nhiều ngày chốt dư nợ.');
      return { kind, total, rows: debtRows, ...(days.size ? { day: [...days][0] } : {}) };
    case 'deposit': {
      if (days.size !== 1) throw new Error(`${name}: cần đúng một ngày báo cáo huy động.`);
      return { kind, total, casaAverage, day: [...days][0],
        ...(accounts.size ? { accounts: [...accounts.values()] } : {}),
        ...(hasDepositCifColumn ? { customerCifs: [...depositCifs].sort() } : {}) };
    }
    case 'customers': return { kind, events };
    case 'cards': return {
      kind, count: [...cardIds].filter(id => !closedCardIds.has(id)).length, unknownPlans: [...unknownPlans].sort(),
      rows: cardRows.filter(row => !closedCardIds.has(row.cardId)), closedCardIds: [...closedCardIds], closedCount,
    };
  }
}
