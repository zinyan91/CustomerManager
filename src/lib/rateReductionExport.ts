import { fmtDate, fmtMoney, fmtNumber, fmtPercent } from './utils';
import type {
  RateReductionLoanResult,
  RateReductionSchedulePeriod,
  RateReductionSummary,
} from './rateReduction';
import type { XlsxCell, XlsxSheet } from './xlsxWriter';

const HEADER_FILL = 'DCE6F1';
const HIGHLIGHT_FILL = 'F0FDF4';
const FOOTER_FILL = 'E0F2FE';
const PERCENT_FMT = '0.00%';
const MONEY_FMT = '#,##0';

export interface RateReductionTdhExportParams {
  loanAmount: number;
  tenorMonths: number;
  prefRateAnnual: number;
  prefMonths: number;
  postPrefRateAnnual: number;
  startMonth: number;
  numMonthsReduce: number;
  rows: RateReductionSchedulePeriod[];
  summary: RateReductionSummary;
}

export interface RateReductionQuickExportItem {
  name: string;
  account: string;
  tenorLabel: string;
  balance: number;
  riskCoefficientStr: string;
  standardRateAnnual: number;
  proposedRateAnnual: number;
  applyLabel: string;
  daysStr: string;
  cofAnnual: number | null;
  result: RateReductionLoanResult;
}

export interface RateReductionQuickExportParams {
  items: RateReductionQuickExportItem[];
  totalBalance: number;
  totalReduced: number;
}

function rateCell(
  rateAnnual: number | null,
  opts?: { bold?: boolean; fill?: string }
): XlsxCell {
  if (rateAnnual === null || !Number.isFinite(rateAnnual)) {
    return { value: '—', style: { align: 'center', fill: opts?.fill } };
  }
  return {
    value: rateAnnual,
    numeric: true,
    style: {
      bold: opts?.bold,
      align: 'right',
      numFmt: PERCENT_FMT,
      fill: opts?.fill,
    },
  };
}

export function buildRateReductionTdhSheet(params: RateReductionTdhExportParams): XlsxSheet {
  const xlsxRows: XlsxCell[][] = [];

  xlsxRows.push([
    {
      value: 'BẢNG TÍNH GIẢM LÃI SUẤT VAY TRUNG DÀI HẠN (GỐC ĐỀU, ACTUAL/365)',
      style: { bold: true, align: 'center', vAlign: 'center', fill: HEADER_FILL },
    },
  ]);

  const subtitleText = [
    `Số tiền vay: ${fmtMoney(params.loanAmount)}`,
    `Thời hạn: ${params.tenorMonths} tháng`,
    `LS ưu đãi: ${fmtPercent(params.prefRateAnnual)} (${params.prefMonths} tháng)`,
    `LS sau ưu đãi: ${fmtPercent(params.postPrefRateAnnual)}`,
    `Áp dụng giảm: tháng ${params.startMonth} → ${params.startMonth + params.numMonthsReduce - 1}`,
  ].join(' | ');

  xlsxRows.push([{ value: subtitleText, style: { italic: true, align: 'center' } }]);
  xlsxRows.push([]);

  const headers = [
    'Kỳ (Tháng)', 'Ngày thanh toán', 'Số ngày thực tế', 'Dư nợ đầu kỳ (VND)',
    'Gốc trả kỳ (VND)', 'LS quy định (%/năm)', 'LS giảm chốt (%/năm)',
    'Chênh lệch ΔLS (%)', 'Tiền giảm lãi kỳ (VND)', 'Lãi chưa giảm (VND)',
    'Lãi sau giảm (VND)', 'Dư nợ cuối kỳ (VND)',
  ];

  xlsxRows.push(
    headers.map(h => ({
      value: h,
      style: { bold: true, align: 'center', vAlign: 'center', wrap: true, fill: HEADER_FILL },
    }))
  );

  params.rows.forEach(r => {
    const fill = r.isReduced ? HIGHLIGHT_FILL : undefined;
    xlsxRows.push([
      { value: r.month, numeric: true, style: { bold: true, align: 'center', fill } },
      { value: fmtDate(r.paymentDate), style: { align: 'center', fill } },
      { value: r.daysInPeriod, numeric: true, style: { align: 'right', numFmt: MONEY_FMT, fill } },
      { value: r.beginningBalance, numeric: true, style: { align: 'right', numFmt: MONEY_FMT, fill } },
      { value: r.principalPayment, numeric: true, style: { align: 'right', numFmt: MONEY_FMT, fill } },
      rateCell(r.standardRateAnnual, { fill }),
      rateCell(r.reducedRateAnnual, { bold: true, fill }),
      rateCell(r.deltaRateAnnual, { fill }),
      { value: r.interestReduced, numeric: true, style: { bold: true, align: 'right', numFmt: MONEY_FMT, fill } },
      { value: r.interestOriginal, numeric: true, style: { align: 'right', numFmt: MONEY_FMT, fill } },
      { value: r.interestFinal, numeric: true, style: { bold: true, align: 'right', numFmt: MONEY_FMT, fill } },
      { value: r.endingBalance, numeric: true, style: { align: 'right', numFmt: MONEY_FMT, fill } },
    ]);
  });

  xlsxRows.push([
    { value: 'TỔNG', style: { bold: true, align: 'center', fill: FOOTER_FILL } },
    { value: '', style: { fill: FOOTER_FILL } },
    { value: '', style: { fill: FOOTER_FILL } },
    { value: '', style: { fill: FOOTER_FILL } },
    { value: params.summary.totalPrincipal, numeric: true, style: { bold: true, align: 'right', numFmt: MONEY_FMT, fill: FOOTER_FILL } },
    { value: '', style: { fill: FOOTER_FILL } },
    { value: '', style: { fill: FOOTER_FILL } },
    { value: 'TỔNG GIẢM LÃI:', style: { bold: true, align: 'right', fill: FOOTER_FILL } },
    { value: params.summary.totalInterestReduced, numeric: true, style: { bold: true, align: 'right', numFmt: MONEY_FMT, fill: FOOTER_FILL } },
    { value: params.summary.totalInterestOriginal, numeric: true, style: { bold: true, align: 'right', numFmt: MONEY_FMT, fill: FOOTER_FILL } },
    { value: params.summary.totalInterestFinal, numeric: true, style: { bold: true, align: 'right', numFmt: MONEY_FMT, fill: FOOTER_FILL } },
    { value: '', style: { fill: FOOTER_FILL } },
  ]);

  return {
    name: 'Giảm lãi trung dài hạn',
    rows: xlsxRows,
    colWidths: [10, 14, 12, 18, 18, 16, 16, 14, 18, 18, 18, 18],
  };
}

export function buildRateReductionQuickSheet(params: RateReductionQuickExportParams): XlsxSheet {
  const xlsxRows: XlsxCell[][] = [];

  xlsxRows.push([
    {
      value: 'BẢNG TÍNH GIẢM LÃI SUẤT VAY (NGẮN HẠN / HẠN MỨC)',
      style: { bold: true, align: 'center', vAlign: 'center', fill: HEADER_FILL },
    },
  ]);

  xlsxRows.push([
    {
      value: `Số khoản vay: ${fmtNumber(params.items.length)} | Tổng số dư: ${fmtMoney(params.totalBalance)}`,
      style: { italic: true, align: 'center' },
    },
  ]);
  xlsxRows.push([]);

  const headers = [
    'STT', 'Khoản vay', 'Tài khoản vay', 'Thời hạn khoản vay', 'Số dư (VND)',
    'HSRR', 'LSCV theo quy định (%/năm)', 'LS đề xuất (%/năm)', 'Chênh lệch LS (%/năm)',
    'Thời hạn áp dụng', 'Số ngày áp dụng (Actual/365)', 'Tiền giảm lãi dự kiến (VND)',
    'COF (%/năm)', 'Margin (%/năm)', 'Margin đề xuất (%/năm)',
  ];

  xlsxRows.push(
    headers.map(h => ({
      value: h,
      style: { bold: true, align: 'center', vAlign: 'center', wrap: true, fill: HEADER_FILL },
    }))
  );

  params.items.forEach((item, idx) => {
    xlsxRows.push([
      { value: idx + 1, numeric: true, style: { align: 'center' } },
      { value: item.name, style: { align: 'left' } },
      { value: item.account, style: { align: 'center' } },
      { value: item.tenorLabel, style: { align: 'center' } },
      { value: item.balance, numeric: true, style: { align: 'right', numFmt: MONEY_FMT } },
      { value: item.riskCoefficientStr, style: { align: 'center' } },
      rateCell(item.standardRateAnnual),
      rateCell(item.proposedRateAnnual),
      rateCell(item.result.deltaRateAnnual),
      { value: item.applyLabel, style: { align: 'left' } },
      { value: item.daysStr, style: { align: 'center' } },
      { value: item.result.interestReduced, numeric: true, style: { bold: true, align: 'right', numFmt: MONEY_FMT } },
      rateCell(item.cofAnnual),
      rateCell(item.result.marginCurrentAnnual),
      rateCell(item.result.marginProposedAnnual),
    ]);
  });

  xlsxRows.push([
    { value: 'TỔNG', style: { bold: true, align: 'center', fill: FOOTER_FILL } },
    { value: '', style: { fill: FOOTER_FILL } },
    { value: '', style: { fill: FOOTER_FILL } },
    { value: '', style: { fill: FOOTER_FILL } },
    { value: params.totalBalance, numeric: true, style: { bold: true, align: 'right', numFmt: MONEY_FMT, fill: FOOTER_FILL } },
    { value: '', style: { fill: FOOTER_FILL } },
    { value: '', style: { fill: FOOTER_FILL } },
    { value: '', style: { fill: FOOTER_FILL } },
    { value: '', style: { fill: FOOTER_FILL } },
    { value: '', style: { fill: FOOTER_FILL } },
    { value: 'TỔNG GIẢM LÃI:', style: { bold: true, align: 'right', fill: FOOTER_FILL } },
    { value: params.totalReduced, numeric: true, style: { bold: true, align: 'right', numFmt: MONEY_FMT, fill: FOOTER_FILL } },
    { value: '', style: { fill: FOOTER_FILL } },
    { value: '', style: { fill: FOOTER_FILL } },
    { value: '', style: { fill: FOOTER_FILL } },
  ]);

  return {
    name: 'Giảm lãi ngắn hạn',
    rows: xlsxRows,
    colWidths: [6, 22, 16, 14, 18, 8, 16, 16, 14, 16, 12, 20, 12, 14, 14],
  };
}
