import { fullLoanMethod } from '../reports/loanMethodLabels';
import type { WorkSheet, utils } from 'xlsx';

export function portfolioSheetText(sheet: WorkSheet, xlsx: typeof utils): string | undefined {
  const first = sheet['!ref'] && xlsx.decode_range(sheet['!ref']).s;
  if (!first || sheet[xlsx.encode_cell(first)]?.v !== 'STT') return;
  const [headers, ...rows] = xlsx.sheet_to_json<string[]>(sheet, { header: 1, raw: false, defval: '' });
  const split = headers?.indexOf('Mã TSBĐ');
  if (headers?.[1] !== 'Mã CIF KH' || headers[2] !== 'Họ tên KH' || split < 4 ||
      !headers.includes('Số KUNN (GNN)') || !headers.includes('Giá trị định giá (VNĐ)')) return;

  const loans = [headers.slice(0, split)];
  const assets = [[...headers.slice(0, 3), ...headers.slice(split)]];
  const method = headers.indexOf('Phương thức vay');
  const hdtd = headers.indexOf('Số HĐTD gốc');
  const kunn = headers.indexOf('Số KUNN (GNN)');
  let contract = '';
  let customer: string[] = [];
  for (const row of rows) {
    if (row[0]?.trim() === 'TỔNG CỘNG') break;
    const identity = row.slice(0, 3);
    if (identity.some(Boolean)) {
      customer = identity;
      contract = '';
    }
    if (method >= 0 && row[method]) row[method] = fullLoanMethod(row[method]);
    if (hdtd >= 0 && row[kunn]) {
      if (row[hdtd]) contract = row[hdtd];
      else row[hdtd] = contract;
    }
    if (!customer.length) return;
    if (row.slice(3, split).some(Boolean)) loans.push([...customer, ...row.slice(3, split)]);
    if (row.slice(split).some(Boolean)) assets.push([...customer, ...row.slice(split)]);
  }
  const csv = (data: string[][]) => xlsx.sheet_to_csv(xlsx.aoa_to_sheet(data));
  return csv(loans) + '\n\n' + csv(assets);
}
