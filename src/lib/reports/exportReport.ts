import type { TrendRange } from '../businessResult/trends';
import type { RateProgramKind } from '../rateQuote';
import { downloadBlob } from '../download';
import { downloadBytes } from '../xlsExport';
import { MIME_XLSX } from '../xlsxWriter';
import { todayIso } from '../utils';
import { gatherSheets } from './gather';
import { buildReportWorkbook, REPORTS } from './registry';
import type { DueBucketFilter } from './dueBucket';
import type { KqkdSheet } from '../../types/businessResult';

export type ExportFormat = 'xlsx' | 'pdf' | 'png';
export interface CurrentExport {
  period?: string;
  trend?: TrendRange;
  focus?: string;
  sheet?: KqkdSheet;
  showHidden?: boolean;
  editing?: boolean;
  columnVisibility?: (defaults: ReadonlySet<string>) => { hiddenColumns: ReadonlySet<string> };
  build?: () => Uint8Array;
}
export interface RateOptions {
  kind: RateProgramKind;
  internal: boolean;
  name: string;
  phone: string;
}

export async function saveBook(book: { name: string; bytes: Uint8Array }, format: ExportFormat) {
  if (format === 'xlsx') return downloadBytes(book.bytes, book.name + '.xlsx', MIME_XLSX);
  const { workbookImages } = await import('../ai/exports/workbookPages');
  const { pageFile } = await import('../ai/exports/pageFile');
  const file = await pageFile(book.name, format, workbookImages(book.bytes, format === 'png'), 'auto');
  downloadBlob(file.blob, file.filename);
}

async function exportRates(date: string, format: ExportFormat, options: RateOptions) {
  const { rateInput, ratePng, rateWorkbook } = await import('../ai/exports/rateFiles');
  const vof = options.internal && options.kind === 'huy_dong';
  const input = await rateInput(options.kind, date, vof);
  input.preparedBy = [options.name.trim(), options.phone.trim()].filter(Boolean).join(' · ');
  const extra = options.internal && !vof ? await (await import('../ai/exports/cofBook')).cofSheets(date) : null;
  const name = 'Lai_suat_' + options.kind + '_' + date + (vof ? '_VOF' : extra ? '_COF' : '');
  if (format === 'xlsx') return saveBook({ ...rateWorkbook(input, extra?.sheets), name }, format);
  const image = await ratePng(input);
  const { pageFile } = await import('../ai/exports/pageFile');
  async function* pages() {
    yield image.blob;
    if (extra) {
      const { workbookImages } = await import('../ai/exports/workbookPages');
      const { tableBook } = await import('../ai/exports/tableBook');
      yield* workbookImages(tableBook(extra.name, extra.sheets).bytes);
    }
  }
  const file = await pageFile(name, format, pages(), 'auto');
  downloadBlob(file.blob, file.filename);
}

export async function exportReport(id: string, format: ExportFormat, period: string, filter: DueBucketFilter,
  rate: RateOptions, current?: CurrentExport) {
  const today = todayIso();
  if (id === 'income-chart') {
    const reports = current?.sheet?.incomeReports?.filter(r => r.day === period);
    if (!reports?.length || format === 'xlsx') throw new Error('Không thể xuất biểu đồ thu chi cho kỳ đã chọn.');
    return (await import('../businessResult/exportIncome')).exportIncome(reports, format);
  }
  if (id === 'rates') return exportRates(period, format, rate);
  if (id === 'kqkd' || id === 'cards' || id === 'trends') {
    if (!current?.sheet) throw new Error('Chưa có báo cáo kinh doanh.');
    const { resultOverview } = await import('../businessResult/resultOverview');
    const view = resultOverview(current.sheet, period, current.showHidden);
    if (period !== view.date) throw new Error('Không tìm thấy ngày chốt đã chọn.');
    if (id === 'trends') {
      const { trendReport } = await import('../businessResult/trends');
      const report = trendReport(view, current.trend ?? 'week', current.focus);
      if (!report.charts.length) throw new Error('Không có chỉ tiêu để xuất.');
      if (format !== 'xlsx') return (await import('../businessResult/exportTrends')).exportTrends(report, format);
      const { tableBook, tableSheet } = await import('../ai/exports/tableBook');
      return saveBook(tableBook('Bien_dong_' + report.range + '_' + period, [tableSheet('Biến động ' + period,
        ['Chỉ tiêu', 'ĐVT', ...report.charts[0].bars.map(b => b.label), 'Khoảng ngày', 'Chênh lệch'],
        report.charts.map(c => [c.label, c.unit, ...c.bars.map(b => b.delta), c.span, c.total]))]), format);
    }
    if (id === 'cards') {
      const { selectCards } = await import('../businessResult/metricCard');
      const cards = selectCards(view.metrics);
      if (!cards.length) throw new Error('Không có thẻ để xuất.');
      if (format !== 'xlsx') return (await import('../businessResult/exportCards')).exportCards(cards, period, format);
      const { tableBook, tableSheet } = await import('../ai/exports/tableBook');
      return saveBook(tableBook('KQKD_the_' + period, [tableSheet('KPI ' + period,
        ['Chỉ tiêu','ĐVT','Thực hiện','Kế hoạch năm','± Hôm trước','± Tuần trước','± Tháng trước','GAP','% Hoàn thành'],
        cards.map(m => [m.label,m.unit,m.actual,m.plan,m.dayDelta,m.weekDelta,m.monthDelta,m.gap,m.percent === null ? null : m.percent / 100]))]), format);
    }
    const { buildKqkdWorkbook } = await import('../businessResult/exportXlsx');
    const { olderMonthIds } = await import('../businessResult/comparison');
    const editing = current.editing && period === view.dates.at(-1)?.date;
    const sheet = editing ? current.sheet : view.sheet;
    const defaults = olderMonthIds(sheet);
    const hiddenColumns = current.columnVisibility?.(defaults).hiddenColumns ?? defaults;
    const bytes = buildKqkdWorkbook(sheet, { includeHidden: current.showHidden, hiddenColumns, editing });
    return saveBook({ name: 'KQKD_chi_tiet_' + period, bytes }, format);
  }
  const def = REPORTS.find(r => r.id === id);
  if (def) {
    const { sheets, errors } = await gatherSheets([def], filter, { todayIso: today });
    if (!sheets.length) throw new Error(errors?.join(' ') || 'Không có dữ liệu để xuất.');
    return saveBook({ name: 'BaoCao_' + id + '_' + today, bytes: buildReportWorkbook(sheets) }, format);
  }
  if (current && (!period || current.period === period)) {
    if (!current.build) throw new Error('Không có dữ liệu phù hợp với bộ lọc hiện tại.');
    return saveBook({ name: 'BaoCao_' + id + '_' + (period || today), bytes: current.build() }, format);
  }
  const source = new Map([['loans','danh-muc'], ['debt','no-nhom'], ['disbursement','thu-no-giai-ngan'],
    ['loan-tracking','khoan-vay'], ['thu-chi','thu-chi']]).get(id);
  if (!source) throw new Error('Chưa có dữ liệu để xuất.');
  const { reportBook } = await import('../ai/exports/reportBook');
  return saveBook(await reportBook(source, period, today), format);
}
