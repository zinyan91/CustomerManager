import { fetchRateProgramsAPI, fetchRateProgramTiersAPI, fetchRateProgramPrepaymentFeesAPI,
  fetchRateProgramFeeOptionsAPI, fetchRateProgramConditionsAPI } from '../../api/rateQuoteApi';
import { findActiveProgram, PAYOUT_MODE_LABELS, type RateProgramKind } from '../../rateQuote';
import { buildRateSheetParts, findRateSheetBlockers, type RateSheetInput } from '../../rateSheet';
import { renderHtmlToPngBlob, A4_LANDSCAPE_PX, A4_PORTRAIT_PX } from '../../htmlToPng';
import logoDataUri from '../../../assets/vietbank-logo.png?inline';
import { tableBook, tableSheet } from './tableBook';

export const rateKinds = {
  'vay-ngan-han': 'cho_vay_ngan_han', 'vay-trung-dai-han': 'cho_vay_trung_dai_han', 'huy-dong': 'huy_dong',
} as const;

export async function rateInput(kind: RateProgramKind, date: string, vof: boolean): Promise<RateSheetInput> {
  const program = findActiveProgram(await fetchRateProgramsAPI(), kind, date);
  if (!program) throw new Error('Không có chương trình hiệu lực ngày ' + date);
  const ids = [program.Id];
  const [tiers, prepaymentFees, feeOptions, conditions] = await Promise.all([
    fetchRateProgramTiersAPI(ids), fetchRateProgramPrepaymentFeesAPI(ids),
    fetchRateProgramFeeOptionsAPI(ids), fetchRateProgramConditionsAPI(ids),
  ]);
  if (vof && (kind !== 'huy_dong' || !tiers.some(t => t.Channel === 'ftp' && t.TenorMonths != null)))
    throw new Error('Chương trình này không có bảng FTP mua (VOF).');
  const input = { program, tiers, prepaymentFees, feeOptions, conditions, logoDataUri, includeFtp: vof, includeFees: true };
  const blockers = findRateSheetBlockers(input);
  if (blockers.length) throw new Error(blockers.map(b => b.message).join(' '));
  return input;
}

export async function ratePng(input: RateSheetInput) {
  const parts = buildRateSheetParts(input);
  if (input.includeFtp && !parts.bodyHtml.includes('FTP mua (VOF)')) throw new Error('Không dựng được bảng VOF.');
  const page = parts.landscape ? A4_LANDSCAPE_PX : A4_PORTRAIT_PX;
  const blob = await renderHtmlToPngBlob({ styles: parts.styles, bodyHtml: parts.bodyHtml, page });
  return { name: parts.fileBase + (input.includeFtp ? '_VOF' : ''), blob, landscape: parts.landscape };
}

export function rateWorkbook(input: RateSheetInput, extra: ReturnType<typeof tableSheet>[] = []) {
  const p = input.program;
  const channels: Record<string,string> = { quay:'Tại quầy', online:'Online', ftp:'FTP mua (VOF)' };
  const sheets = [tableSheet('Chương trình', ['Văn bản','Tên','Hiệu lực từ','Đến ngày'],
    [[p.DocumentNumber,p.Name,p.EffectiveFrom,p.EffectiveTo ?? '']])];
  for (const ftp of input.includeFtp ? [false,true] : [false]) {
    const tiers = input.tiers.filter(t => (t.Channel === 'ftp') === ftp);
    sheets.push(tableSheet(ftp ? 'VOF' : 'Lãi suất',
      ['Gói hoặc kỳ hạn','Kênh','Bậc số dư','Trả lãi','Cố định (tháng)','Kỳ hạn tối thiểu (tháng)','% Lãi suất năm','% Phí tối thiểu','Ghi chú'],
      tiers.map(t => [t.Label,channels[t.Channel ?? ''] ?? '',t.BalanceTierLabel ?? '',t.PayoutMode ? PAYOUT_MODE_LABELS[t.PayoutMode] : '',
        t.FixedMonths ?? null,t.MinTenorMonths ?? null,t.RateAnnual ?? null,t.MinFeeRatio ?? null,t.Note ?? ''])));
  }
  if (input.prepaymentFees?.length) sheets.push(tableSheet('Phí trả trước', ['Từ năm','Đến năm','% Phí','Áp dụng','Ghi chú'],
    input.prepaymentFees.map(f => [f.YearFrom,f.YearTo ?? null,f.FeeRatio ?? null,f.AppliesTo ?? '',f.Note ?? ''])));
  if (input.feeOptions?.length) sheets.push(tableSheet('Tùy chọn phí', ['Gói','Phương án','% Tối thiểu','% Tại quầy','Ghi chú'],
    input.feeOptions.map(f => [f.PackageGroup,f.OptionLabel,f.MinFeeRatio ?? null,f.CounterFeeRatio ?? null,f.Note ?? ''])));
  if (input.conditions?.length) sheets.push(tableSheet('Điều kiện', ['Nội dung'],input.conditions.map(c => [c.Content])));
  if (input.preparedBy) sheets.push(tableSheet('Liên hệ', ['Nhân viên tư vấn'], [[input.preparedBy]]));
  sheets.push(...extra);
  return tableBook('Lai_suat_' + p.Kind + '_' + p.EffectiveFrom + (input.includeFtp ? '_VOF' : ''),sheets);
}
