import { foldVi } from '../../textFold';
import type { DisbursementReport, DisbursementRow } from '../../../types/disbursementReport';
import { disbursementPeriodLabel } from '../../disbursementReport/periodLabel';
import {
  disbursementTotals, fillMissingOfficers, isSettled, summarizeByOfficer,
} from '../../disbursementReport/summary';
import { officerName, type OfficerNames } from '../../disbursementReport/officers';

const MAX_LIST = 30;

const so = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 0 });
const fold = (s: string) => foldVi(s).trim();
const ngay = (iso: string | null) => (iso ? iso.split('-').reverse().join('/') : '—');

const HEAD = '| Mã KH | Tên KH | Dư nợ đầu kỳ | Giải ngân | Thu nợ | Dư nợ cuối kỳ | Ngày mở | Ngày đáo hạn | Cán bộ QL |';
const SEP = '| --- | --- | --- | --- | --- | --- | --- | --- | --- |';
const line = (r: DisbursementRow, names: OfficerNames) =>
  `| ${r.customerCode} | ${r.customerName} | ${so(r.openingBalance)} | ${so(r.disbursed)} | ${so(r.collected)} | ${so(r.closingBalance)} | ${ngay(r.openDate)} | ${ngay(r.dueDate)} | ${officerName(r.officerCode, names) || '—'} |`;

function bang(tieuDe: string, rows: DisbursementRow[], names: OfficerNames): string[] {
  if (rows.length === 0) return [];
  const out = ['', `#### ${tieuDe} (${rows.length} khoản)`, HEAD, SEP, ...rows.slice(0, MAX_LIST).map(r => line(r, names))];
  if (rows.length > MAX_LIST) out.push(`*(Còn ${rows.length - MAX_LIST} khoản nữa; truyền tuKhoa để xem riêng.)*`);
  return out;
}

/**
 * Thu nợ – giải ngân (file biến động dư nợ hằng tháng đã nạp) cho AI: xu hướng các kỳ, kỳ mới nhất theo cán bộ,
 * các khoản giải ngân, thu nợ lớn và tất toán; có từ khóa thì tra các khoản của một khách hàng qua các kỳ.
 */
export function dinhDangThuNoGiaiNganChoAi(reports: DisbursementReport[], tuKhoa = '', names: OfficerNames = {}): string {
  if (reports.length === 0) return '### Thu nợ giải ngân\nChưa có kỳ thu nợ giải ngân nào được nạp lên hệ thống.';
  // Khoản thiếu mã cán bộ gán theo khách hàng như trên giao diện.
  const sorted = [...reports].sort((a, b) => a.period.localeCompare(b.period)).map(r => ({ ...r, rows: fillMissingOfficers(r.rows) }));
  const lines = [
    `### Thu nợ giải ngân (các kỳ đã nạp: ${sorted.map(r => disbursementPeriodLabel(r.period, r.fileName)).join(', ')}; dư nợ cuối kỳ = đầu kỳ + giải ngân − thu nợ)`,
  ];

  if (tuKhoa) {
    const kw = fold(tuKhoa);
    const found = sorted.flatMap(r => r.rows
      .filter(x =>
        fold(x.customerCode).includes(kw)
        || fold(x.customerName).includes(kw)
        || fold(x.officerCode).includes(kw)
        || fold(officerName(x.officerCode, names)).includes(kw))
      .map(x => `| ${disbursementPeriodLabel(r.period, r.fileName)} ${line(x, names)}`));
    if (found.length === 0) return [...lines, `Không có khoản vay nào khớp "${tuKhoa}" trong các kỳ đã nạp.`].join('\n');
    return [...lines, `#### Khoản vay khớp "${tuKhoa}"`, `| Kỳ ${HEAD}`, `| --- ${SEP}`, ...found.slice(0, MAX_LIST)].join('\n');
  }

  lines.push('', '#### Theo kỳ', '| Kỳ | Số KH | Dư nợ đầu kỳ | Giải ngân (số khoản) | Thu nợ | Dư nợ cuối kỳ | Khoản tất toán |', '| --- | --- | --- | --- | --- | --- | --- |');
  for (const r of sorted) {
    const t = disbursementTotals(r.rows);
    lines.push(`| ${disbursementPeriodLabel(r.period, r.fileName)} | ${t.customers} | ${so(t.openingBalance)} | ${so(t.disbursed)} (${t.disbursedLoans}) | ${so(t.collected)} | ${so(t.closingBalance)} | ${t.settledLoans} |`);
  }

  const latest = sorted[sorted.length - 1];
  const label = disbursementPeriodLabel(latest.period, latest.fileName);
  lines.push('', `#### Theo cán bộ quản lý ${label}`, '| Cán bộ quản lý | Số KH | Giải ngân | Thu nợ | Dư nợ cuối kỳ | Tăng/(giảm) |', '| --- | --- | --- | --- | --- | --- |');
  for (const s of summarizeByOfficer(latest.rows)) {
    lines.push(`| ${officerName(s.officerCode, names)} | ${s.customers} | ${so(s.disbursed)} | ${so(s.collected)} | ${so(s.closingBalance)} | ${so(s.closingBalance - s.openingBalance)} |`);
  }

  const byAmount = (pick: (r: DisbursementRow) => number) => (a: DisbursementRow, b: DisbursementRow) => pick(b) - pick(a);
  lines.push(...bang(`Giải ngân ${label}`, latest.rows.filter(r => r.disbursed > 0).sort(byAmount(r => r.disbursed)), names));
  lines.push(...bang(`Tất toán ${label}`, latest.rows.filter(isSettled).sort(byAmount(r => r.collected)), names));
  lines.push(...bang(`Thu nợ một phần ${label}`, latest.rows.filter(r => r.collected > 0 && !isSettled(r)).sort(byAmount(r => r.collected)), names));
  return lines.join('\n');
}
