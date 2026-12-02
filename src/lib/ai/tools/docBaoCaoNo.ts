import type { DebtReport, DebtTransition } from '../../../types/debtReport';
import { listGroupedDebt, summarizeGroupedDebt } from '../../debtReport/groupedDebt';
import { CHANGED_KINDS, compareDebtReports, debtReportTotals, effectiveGroup, periodLabel, summarizeTransitions, TRANSITION_LABELS } from '../../debtReport/transitions';

const MAX_LIST = 30;

const so = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 0 });
const tyLe = (a: number, b: number) => (b > 0 ? `${((a / b) * 100).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}%` : '—');
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase().trim();
const nhom = (g: number | null) => (g === null ? '—' : String(g));

/** Diễn biến các kỳ: số KH, dư nợ, dư nợ nhóm 2 và nhóm 3–5 (nợ xấu), TLDP phải trích. */
function xuHuong(reports: DebtReport[]): string[] {
  const lines = ['| Kỳ | Số KH | Tổng dư nợ | Dư nợ nhóm 2 | Dư nợ nhóm 3–5 | Tỷ lệ nợ xấu | TLDP phải trích |', '| --- | --- | --- | --- | --- | --- | --- |'];
  for (const r of reports) {
    const t = debtReportTotals(r.rows);
    const g2 = r.rows.filter(x => effectiveGroup(x) === 2).reduce((s, x) => s + x.totalDebt, 0);
    const xau = r.rows.filter(x => (effectiveGroup(x) ?? 1) >= 3).reduce((s, x) => s + x.totalDebt, 0);
    lines.push(`| ${periodLabel(r.period)} | ${r.rows.length} | ${so(t.totalDebt)} | ${so(g2)} | ${so(xau)} | ${tyLe(xau, t.totalDebt)} | ${so(t.provisionThisMonth)} |`);
  }
  return lines;
}

/** Phân bố theo nhóm nợ tham chiếu CIC của một kỳ. */
function phanBoNhom(r: DebtReport): string[] {
  const total = debtReportTotals(r.rows).totalDebt;
  const lines = ['| Nhóm | Số KH | Dư nợ | Tỷ trọng |', '| --- | --- | --- | --- |'];
  for (const g of [1, 2, 3, 4, 5]) {
    const rows = r.rows.filter(x => (effectiveGroup(x) ?? 1) === g);
    if (rows.length === 0) continue;
    const debt = rows.reduce((s, x) => s + x.totalDebt, 0);
    lines.push(`| ${g} | ${rows.length} | ${so(debt)} | ${tyLe(debt, total)} |`);
  }
  return lines;
}

function danhSachChuyenNhom(list: DebtTransition[], from: string, to: string): string[] {
  const lines: string[] = [];
  for (const s of summarizeTransitions(list)) {
    lines.push(`- ${TRANSITION_LABELS[s.kind]}: **${s.count} KH**, dư nợ ${s.kind === 'closed' ? from : to} ${so(s.debt)}`);
  }
  const cic = list.filter(t => t.kind === 'cic').length;
  if (cic > 0) lines.push(`- Trong đó theo CIC (nhóm giữ nguyên giữa hai kỳ nhưng ${to} nhóm CIC cao hơn nhóm tự phân loại): **${cic} KH**`);
  const changed = list.filter(t => CHANGED_KINDS.includes(t.kind));
  if (changed.length > 0) {
    lines.push('', `| Mã KH | Tên KH | Nhóm ${from} | Nhóm tự PL ${to} | Nhóm CIC ${to} | Dư nợ ${to} | TLDP phải trích ${to} | TCTD nhóm cao hơn |`, '| --- | --- | --- | --- | --- | --- | --- | --- |');
    for (const t of changed.slice(0, MAX_LIST)) {
      lines.push(`| ${t.customerCode} | ${t.customerName} | ${nhom(t.fromGroup)} | ${nhom(t.toSelfGroup)} | ${nhom(t.toGroup)} | ${so(t.toDebt)} | ${so(t.toProvision)} | ${t.higherGroupLender || '—'} |`);
    }
    if (changed.length > MAX_LIST) lines.push(`*(Còn ${changed.length - MAX_LIST} KH đổi nhóm nữa; truyền tuKhoa để xem riêng.)*`);
  }
  return lines;
}

/** Một khách hàng qua các kỳ, theo mã hoặc tên (không phân biệt dấu). */
function traCuuKhachHang(reports: DebtReport[], tuKhoa: string): string[] {
  const kw = fold(tuKhoa);
  const lines = [`#### Khách hàng khớp "${tuKhoa}"`, '| Kỳ | Mã KH | Tên KH | Nhóm tự PL | Nhóm CIC | Dư nợ | TLDP phải trích | (Hoàn)/Bổ sung | TCTD nhóm cao hơn |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- |'];
  let count = 0;
  for (const r of reports) {
    for (const x of r.rows) {
      if (!x.customerCode.includes(kw) && !fold(x.customerName).includes(kw)) continue;
      if (++count > MAX_LIST) break;
      lines.push(`| ${periodLabel(r.period)} | ${x.customerCode} | ${x.customerName} | ${nhom(x.selfGroup)} | ${nhom(x.cicGroup)} | ${so(x.totalDebt)} | ${so(x.provisionThisMonth)} | ${so(x.provisionDelta)} | ${x.higherGroupLender || '—'} |`);
    }
  }
  if (count === 0) return [`Không có khách hàng nào khớp "${tuKhoa}" trong các kỳ báo cáo nợ đã nạp.`];
  return lines;
}

/**
 * Báo cáo nợ (file nợ nhóm hằng tháng đã nạp) cho AI: xu hướng các kỳ, phân bố nhóm kỳ mới nhất,
 * KH nhóm 2–5, chuyển nhóm so với kỳ trước; có từ khóa thì tra một khách hàng qua các kỳ.
 */
export function dinhDangBaoCaoNoChoAi(reports: DebtReport[], tuKhoa = ''): string {
  if (reports.length === 0) return '### Báo cáo nợ\nChưa có kỳ báo cáo nợ nào được nạp lên hệ thống.';
  const sorted = [...reports].sort((a, b) => a.period.localeCompare(b.period));
  const latest = sorted[sorted.length - 1];
  const prev = sorted.length > 1 ? sorted[sorted.length - 2] : null;
  const lines = [
    `### Báo cáo nợ (các kỳ đã nạp: ${sorted.map(r => periodLabel(r.period)).join(', ')}; nhóm nợ so sánh là nhóm tham chiếu CIC)`,
  ];
  if (tuKhoa) return [...lines, ...traCuuKhachHang(sorted, tuKhoa)].join('\n');

  lines.push('', '#### Xu hướng theo kỳ', ...xuHuong(sorted));
  lines.push('', `#### Phân bố nhóm nợ ${periodLabel(latest.period)}`, ...phanBoNhom(latest));

  const grouped = listGroupedDebt(latest, prev);
  if (grouped.length > 0) {
    const s = summarizeGroupedDebt(grouped, latest);
    const so2 = prev ? ` (so với ${periodLabel(prev.period)}: hiện hữu = kỳ đó đã nợ nhóm 2–5; mới vào nhóm = kỳ đó nhóm 1 hoặc chưa có)` : '';
    lines.push('', `#### Khách hàng nợ nhóm 2–5 kỳ ${periodLabel(latest.period)}${so2}`);
    lines.push(`- Tổng: **${s.total.count} KH**, dư nợ ${so(s.total.debt)}${prev ? `; hiện hữu ${s.total.existing} KH, mới vào nhóm ${s.total.fresh} KH` : ''}; ${s.total.cic} KH bị xếp nhóm theo CIC (nhóm CIC cao hơn nhóm tự phân loại, do nợ ở TCTD khác).`);
    lines.push('', '| Mã KH | Tên KH | Nhóm tự PL | Nhóm CIC | Xếp theo | Nhóm kỳ trước | Tình trạng | Dư nợ | TLDP phải trích | (Hoàn)/Bổ sung | TCTD nhóm cao hơn |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
    for (const c of grouped.slice(0, MAX_LIST)) {
      const status = c.status === 'existing' ? 'Hiện hữu' : c.status === 'new' ? 'Mới vào nhóm' : '—';
      const prevG = c.prevGroup === undefined ? '—' : c.prevGroup === null ? 'chưa có' : String(c.prevGroup);
      lines.push(`| ${c.customerCode} | ${c.customerName} | ${nhom(c.selfGroup)} | ${c.group} | ${c.byCic ? 'CIC' : 'Tự PL'} | ${prevG} | ${status} | ${so(c.totalDebt)} | ${so(c.provision)} | ${so(c.provisionDelta)} | ${c.higherGroupLender || '—'} |`);
    }
    if (grouped.length > MAX_LIST) lines.push(`*(Còn ${grouped.length - MAX_LIST} KH nữa.)*`);
  }

  if (prev) {
    const from = periodLabel(prev.period);
    const to = periodLabel(latest.period);
    lines.push('', `#### Chuyển nhóm nợ ${from} → ${to}`, ...danhSachChuyenNhom(compareDebtReports(prev, latest), from, to));
  }
  return lines.join('\n');
}
