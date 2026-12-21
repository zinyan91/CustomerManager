import { shortLoanMethod } from './loanMethodLabels';
import type { LoanTrackingRow } from '../../types/loanTracking';
import { reconcilePortfolio, type PortfolioLoan, type ExtraAccounts } from './portfolioTracking';
import type { Collateral, Customer } from '../../types';
import {
  buildActivePortfolioData,
  findMatchedCollaterals,
  formatAppraisalDaysRemaining,
  type CustomerPortfolioExportParams,
  type PortfolioKunnRowData,
} from '../customerPortfolioExport';
import { pledgePortfolioRows } from '../pledgePortfolio';
import { buildDepositPortfolioData, type DepositRowData } from '../depositPortfolio';
import { filterActiveCustomers } from '../customerStatus';
import { appraisalExpiryDate, assetClassLabel, collateralValue } from '../collateralMath';
import { fmtDate, todayIso } from '../utils';
import { matchesDebtGroup, type DebtGroupFilter } from './debtGroup';
import { appraisalTone, hdtdEndTone, kunnDueTone, toneOfDate, type PortfolioTone } from './portfolioTone';

export type PortfolioColKind = 'text' | 'center' | 'money' | 'rate' | 'amount';

export interface PortfolioColumn {
  header: string;
  width: number;
  kind: PortfolioColKind;
  sum: boolean;
}

export interface PortfolioCell {
  rowSpan?: number;
  value: string | number;
  tone: PortfolioTone | null;
}

export type PortfolioTableId = 'secured' | 'matrix' | 'pledge' | 'deposit';

export interface PortfolioTable {
  id: PortfolioTableId;
  title: string;
  sheetName: string;
  columns: PortfolioColumn[];
  rows: PortfolioCell[][];
  totals: (number | null)[];
}

export const PORTFOLIO_FROZEN_COLUMNS = 3;

interface ColDef<T> {
  header: string;
  width: number;
  kind: PortfolioColKind;
  get: (row: T) => string | number;
  sum?: boolean;
  oncePerContract?: boolean;
  mergeContract?: boolean;
  fromAccount?: (row: LoanTrackingRow) => string | number;
  tone?: (row: T) => PortfolioTone | null;
}

type Numbered<T> = T & { stt: number };

function toTable<T>(id: PortfolioTableId, title: string, sheetName: string, cols: ColDef<Numbered<T>>[], items: T[]): PortfolioTable {
  const numbered = items.map((item, i) => ({ ...item, stt: i + 1 }));
  return {
    id,
    title,
    sheetName,
    columns: cols.map(c => ({ header: c.header, width: c.width, kind: c.kind, sum: Boolean(c.sum) })),
    rows: numbered.map(row => cols.map(c => ({ value: c.get(row), tone: c.tone?.(row) ?? null }))),
    totals: cols.map(c => (c.sum ? numbered.reduce((acc, row) => acc + Number(c.get(row) || 0), 0) : null)),
  };
}

const kunnTone = toneOfDate(kunnDueTone);
const hdtdTone = toneOfDate(hdtdEndTone);
const collateralTone = toneOfDate(appraisalTone);

const loanMethodOf = (r: PortfolioKunnRowData) =>
  r.kunn.LoanMethod || (r.kunn.ContractType === 0 ? 'Hạn mức tín dụng' : 'Cho vay từng lần');
const rateText = (r: PortfolioKunnRowData) => `${r.interestRatePercent.toFixed(2)}%`;
const joinOr = (parts: string[]) => parts.filter(Boolean).join('; ') || '—';
const booksValue = (r: PortfolioKunnRowData) => r.matchedCollaterals.reduce((acc, c) => acc + collateralValue(c), 0);

function customerCols<T extends { customer: { CifKh?: string | null; FullName: string } }>(): ColDef<Numbered<T>>[] {
  return [
    { header: 'STT', width: 6, kind: 'center', get: r => r.stt },
    { header: 'Mã CIF KH', width: 14, kind: 'center', get: r => r.customer.CifKh || '—' },
    { header: 'Họ tên KH', width: 28, kind: 'text', get: r => r.customer.FullName || '—' },
  ];
}

const debtGroupCol = <T extends PortfolioKunnRowData>(): ColDef<T> =>
  ({ header: 'Nhóm nợ', width: 10, kind: 'center', get: r => r.debtGroup });

function loanCols<T extends PortfolioLoan>(today: string, sum: boolean, accounts = false): ColDef<T>[] {
  return [
    { header: 'Phương thức vay', width: 18, kind: 'text', get: loanMethodOf },
    { header: 'Số HĐTD gốc', width: 28, kind: 'center', mergeContract: true, get: r => r.masterHdtdNumber },
    { header: 'Số KUNN (GNN)', width: 26, kind: 'center', get: r => r.kunn.ContractNumber },
    ...(accounts ? [{ header: 'Số tài khoản', width: 18, kind: 'center' as const,
      get: (r: T) => r.account ?? '', fromAccount: (r: LoanTrackingRow) => r.account }] : []),
    { header: 'Tổng mức cấp (VNĐ)', width: 20, kind: 'money', sum, oncePerContract: true,
      get: r => r.creditContract ? r.creditContract.ContractAmount ?? r.kunn.CreditLimitAmount ?? '' : r.grantedLimit },
    { header: 'Số tiền nhận nợ (VNĐ)', width: 20, kind: 'money', get: r => r.principalAmount, sum },
    { header: 'Dư nợ hiện hữu (VNĐ)', width: 20, kind: 'money', get: r => r.currentBalance, sum, fromAccount: r => r.convertedBalance ?? '' },
    { header: 'Lãi suất (%/năm)', width: 15, kind: 'rate', get: rateText, fromAccount: r => r.rate == null ? '' : r.rate.toFixed(2) + '%' },
    { header: 'Ngày giải ngân', width: 16, kind: 'center', get: r => fmtDate(r.disbursementDate) },
    { header: 'Thời hạn GNN', width: 15, kind: 'center', get: r => r.kunnTenor },
    { header: 'Ngày kết thúc GNN', width: 16, kind: 'center', get: r => fmtDate(r.kunnDueDate), fromAccount: r => fmtDate(r.maturity),
      tone: r => kunnTone(r.kunnDueDate, today) },
    { header: 'Ngày ký HĐTD', width: 16, kind: 'center', get: r => fmtDate(r.hdtdStartDate) },
    { header: 'Thời hạn HĐTD', width: 15, kind: 'center', get: r => r.hdtdTenor },
    { header: 'Ngày kết thúc HĐTD', width: 16, kind: 'center', get: r => fmtDate(r.hdtdEndDate),
      tone: r => hdtdTone(r.hdtdEndDate, today) },
  ];
}

function appraisalCols<T>(today: string, pick: (row: T) => Collateral | null): ColDef<T>[] {
  const info = (row: T) => {
    const c = pick(row);
    return c ? formatAppraisalDaysRemaining(c, today) : null;
  };
  const tone = (row: T) => {
    const c = pick(row);
    return c ? collateralTone(appraisalExpiryDate(c), today) : null;
  };
  return [
    { header: 'Ngày kết thúc định giá', width: 18, kind: 'center', get: r => info(r)?.expiryDate ?? '—', tone },
    { header: 'Số ngày còn lại', width: 18, kind: 'center', get: r => info(r)?.daysRemainingLabel ?? '—', tone },
  ];
}

type AssetRow = { col: Collateral | null };

function assetCols(today: string): ColDef<AssetRow>[] {
  return [
    { header: 'Mã TSBĐ', width: 18, kind: 'center', get: r => r.col?.AssetCode || '—' },
    { header: 'Địa chỉ TSBĐ', width: 46, kind: 'text', get: r => r.col?.Address || '—' },
    { header: 'Giá trị định giá (VNĐ)', width: 22, kind: 'money', sum: true, get: r => (r.col ? collateralValue(r.col) : 0) },
    { header: 'Loại TSBĐ', width: 20, kind: 'text', get: r => (r.col ? assetClassLabel(r.col.AssetType) : '—') },
    { header: 'Ngày định giá', width: 16, kind: 'center', get: r => (r.col ? fmtDate(r.col.AppraisalDate) : '—') },
    { header: 'Hiệu lực định giá', width: 15, kind: 'center', get: r => (r.col ? `${r.col.AppraisalTenorMonths || 12} tháng` : '—') },
    ...appraisalCols<AssetRow>(today, r => r.col),
  ];
}

export function compactKunnNumber(number: string) {
  return number.trim().match(/\/\s*(GNN-\d+)$/i)?.[1] ?? number;
}

export function portfolioDisplayValue(header: string, value: PortfolioCell['value']) {
  if (header === 'Số KUNN (GNN)') return compactKunnNumber(String(value));
  if (header === 'Phương thức vay' && typeof value === 'string') return shortLoanMethod(value);
  return value;
}

function groupContracts(loans: PortfolioKunnRowData[]) {
  const groups = new Map<string, PortfolioKunnRowData[]>();
  for (const loan of loans) {
    const id = loan.creditContract?.Id ?? loan.kunn.CreditContractId;
    const number = loan.masterHdtdNumber.trim();
    const key = id != null ? `id:${id}`
      : number && number !== '—' && number !== 'HĐTD-CHÍNH' ? `number:${number}` : `loan:${loan.kunn.Id}`;
    const group = groups.get(key) ?? [];
    group.push(loan);
    groups.set(key, group);
  }
  return Array.from(groups.values())
    .sort(([a], [b]) => (a.creditContract?.ContractStartDate ?? '').localeCompare(b.creditContract?.ContractStartDate ?? '')
      || (a.creditContract?.Id ?? 0) - (b.creditContract?.Id ?? 0))
    .flatMap(group => group.map((loan, i) => ({ loan, span: i ? 0 : group.length })));
}

function securedTable(data: PortfolioLoan[], today: string, extra: ExtraAccounts): PortfolioTable {
  const customers = new Map<number, { customer: Customer; loans: PortfolioLoan[] }>();
  for (const loan of data) {
    const group = customers.get(loan.customer.Id) ?? { customer: loan.customer, loans: [] };
    group.loans.push(loan);
    customers.set(loan.customer.Id, group);
  }
  for (const { customer } of extra.values()) {
    if (!customers.has(customer.Id)) customers.set(customer.Id, { customer, loans: [] });
  }
  const accounts = extra.size > 0 || data.some(r => r.account);
  const loanColumns = [debtGroupCol<PortfolioLoan>(), ...loanCols<PortfolioLoan>(today, true, accounts)];
  const assets = assetCols(today);
  const table = toTable<PortfolioKunnRowData>('secured', 'Vay có TSBĐ', 'Vay_Co_TSBD', [
    ...customerCols<PortfolioKunnRowData>(), ...loanColumns,
  ], []);
  table.columns.push(...assets.map(({ header, width, kind, sum }) => ({ header, width, kind, sum: !!sum })));
  const ordered = Array.from(customers.values()).sort((a, b) => a.customer.FullName.localeCompare(b.customer.FullName, 'vi'));
  for (const [index, { customer, loans }] of ordered.entries()) {
    const unlinked = extra.get(customer.Id)?.rows ?? [];
    const unique = new Map(loans.flatMap(l => l.matchedCollaterals.map(c => [c.Id, c] as const)));
    const items = Array.from(unique.values());
    const grouped = groupContracts(loans);
    const count = Math.max(items.length, grouped.length + unlinked.length);
    for (let i = 0; i < count; i++) {
      const { loan, span } = grouped[i] ?? {};
      const account = unlinked[i - grouped.length];
      const col = items[i];
      table.rows.push([
        ...customerCols<{ customer: Customer }>().map(c => ({ value: c.get({ customer, stt: index + 1 }), tone: null, rowSpan: i ? 0 : count })),
        ...loanColumns.map(c => loan && !(span === 0 && c.oncePerContract && loan.creditContract)
          ? { value: c.get(loan), tone: c.tone?.(loan) ?? null, rowSpan: c.mergeContract ? span : undefined }
          : { value: account ? c.fromAccount?.(account) ?? '' : '', tone: null }),
        ...assets.map(c => col ? { value: c.get({ col }), tone: c.tone?.({ col }) ?? null } : { value: '', tone: null }),
      ]);
    }
  }
  table.totals = table.columns.map((c, i) => c.sum ? table.rows.reduce((n, row) => n + Number(row[i].value), 0) : null);
  return table;
}

function matrixTable(data: PortfolioKunnRowData[], today: string): PortfolioTable {
  type Item = PortfolioKunnRowData & { col: Collateral | null };
  type Row = Numbered<Item>;
  const expanded: Item[] = data.flatMap(r => {
    const linked = findMatchedCollaterals(r.kunn, r.creditContract, r.matchedCollaterals, false);
    return (linked.length ? linked : [null]).map(col => ({ ...r, col }));
  });
  const matrix = toTable<Item>('matrix', 'Chi tiết KUNN – TSBĐ', 'Chi_Tiet_KUNN_TSBD', [
    ...customerCols<Item>(),
    debtGroupCol<Row>(),
    ...loanCols<Row>(today, false),
    ...assetCols(today),
  ], expanded);
  const unique = new Map(expanded.flatMap(({ col }) => col ? [[col.Id, col] as const] : []));
  const valueIndex = matrix.columns.findIndex(c => c.sum);
  matrix.totals[valueIndex] = Array.from(unique.values()).reduce((sum, c) => sum + collateralValue(c), 0);
  return matrix;
}

function pledgeTable(data: PortfolioKunnRowData[], today: string): PortfolioTable {
  type Row = Numbered<PortfolioKunnRowData>;
  return toTable<PortfolioKunnRowData>('pledge', 'Vay cầm cố', 'Vay_Cam_Co', [
    ...customerCols<PortfolioKunnRowData>(),
    debtGroupCol<Row>(),
    { header: 'Số HĐ cầm cố', width: 26, kind: 'center', get: r => r.kunn.ContractNumber },
    { header: 'Số tiền vay (VNĐ)', width: 20, kind: 'money', get: r => r.principalAmount, sum: true },
    { header: 'Dư nợ hiện hữu (VNĐ)', width: 20, kind: 'money', get: r => r.currentBalance, sum: true },
    { header: 'Lãi suất (%/năm)', width: 15, kind: 'rate', get: rateText },
    { header: 'Ngày giải ngân', width: 16, kind: 'center', get: r => fmtDate(r.disbursementDate) },
    { header: 'Thời hạn', width: 14, kind: 'center', get: r => r.kunnTenor },
    { header: 'Ngày đáo hạn', width: 16, kind: 'center', get: r => fmtDate(r.kunnDueDate),
      tone: r => kunnTone(r.kunnDueDate, today) },
    { header: 'Sổ tiết kiệm cầm cố', width: 26, kind: 'text', get: r => joinOr(r.matchedCollaterals.map(c => c.AssetCode || '')) },
    { header: 'Giá trị sổ cầm cố (VNĐ)', width: 22, kind: 'money', sum: true, get: booksValue },
  ], data);
}

function depositTable(data: DepositRowData[]): PortfolioTable {
  return toTable<DepositRowData>('deposit', 'Huy động', 'Huy_Dong', [
    ...customerCols<DepositRowData>(),
    { header: 'Số sổ / CCTG', width: 20, kind: 'center', get: r => r.book.BookNumber },
    { header: 'Loại tiền gửi', width: 24, kind: 'text', get: r => r.depositTypeLabel },
    { header: 'Loại tiền', width: 10, kind: 'center', get: r => r.book.Currency || 'VND' },
    { header: 'Số tiền gửi (nguyên tệ)', width: 20, kind: 'amount', get: r => r.book.Amount },
    { header: 'Quy đổi VNĐ', width: 20, kind: 'money', get: r => r.amountVnd, sum: true },
    { header: 'Lãi suất (%/năm)', width: 15, kind: 'rate',
      get: r => (r.book.InterestRate === null ? '—' : `${r.book.InterestRate.toFixed(2)}%`) },
    { header: 'Ngày mở', width: 14, kind: 'center', get: r => fmtDate(r.book.OpenDate) },
    { header: 'Kỳ hạn', width: 12, kind: 'center', get: r => r.tenorLabel },
    { header: 'Ngày đáo hạn', width: 14, kind: 'center', get: r => fmtDate(r.maturityDate) },
    { header: 'Phương thức lãnh lãi', width: 20, kind: 'text', get: r => r.interestPaymentLabel },
    { header: 'Đang cầm cố cho HĐ', width: 24, kind: 'text', get: r => joinOr(r.pledgedContracts) },
  ], data);
}

const byCustomerThenContract = (a: PortfolioKunnRowData, b: PortfolioKunnRowData) =>
  a.customer.FullName.localeCompare(b.customer.FullName, 'vi')
  || a.kunn.ContractNumber.localeCompare(b.kunn.ContractNumber, 'vi');

export function buildLoanPortfolioTables(
  params: CustomerPortfolioExportParams & { trackingRows?: LoanTrackingRow[] },
  filter: DebtGroupFilter = 'all',
): PortfolioTable[] {
  const today = params.todayStr || todayIso();
  const inGroup = (r: PortfolioKunnRowData) => matchesDebtGroup(r.debtGroup, filter);
  const loans = buildActivePortfolioData({ ...params, todayStr: today, pledge: undefined });
  const { merged, extra } = reconcilePortfolio(loans, filterActiveCustomers(params.customers), params.trackingRows ?? []);
  const secured = merged.filter(inGroup);
  const pledgeRows = params.pledge
    ? pledgePortfolioRows(params.pledge, filterActiveCustomers(params.customers), today).filter(inGroup).sort(byCustomerThenContract)
    : [];
  const tables = [
    securedTable(secured, today, filter === 'all' ? extra : new Map()),
    matrixTable(secured, today),
    pledgeTable(pledgeRows, today),
  ];
  if (filter === 'all') {
    tables.push(depositTable(params.pledge ? buildDepositPortfolioData(params.pledge, params.customers) : []));
  }
  return tables;
}
