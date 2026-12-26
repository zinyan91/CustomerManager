import { changes, dated, detailColumns } from '../../businessResult/comparison';
import { reportingSheet } from '../../businessResult/reportedProfit';
import { gapCompletion } from '../../businessResult/gapCompletion';
import { incomeText } from '../../businessResult/incomeExpense';
import { fetchKqkdSheetAPI } from '../../api/businessResultApi';
import { fetchDebtReportsAPI } from '../../api/debtReportApi';
import { fetchDisbursementReportsAPI } from '../../api/disbursementReportApi';
import { fetchLoanOfficersAPI } from '../../api/loanOfficerApi';
import type { OfficerNames } from '../../disbursementReport/officers';
import type { DisbursementReport } from '../../../types/disbursementReport';
import { dinhDangThuNoGiaiNganChoAi } from './docThuNoGiaiNgan';
import { cellValue, formatKqkdNumber, visibleRows } from '../../businessResult/sheet';
import type { DebtReport } from '../../../types/debtReport';
import { dinhDangBaoCaoNoChoAi } from './docBaoCaoNo';
import { selectAlertRows, type AlertSnapshot } from '../../reports/alertData';
import { loadAlertSnapshot } from '../../reports/alertLoader';
import { fullLoanMethod, shortLoanMethod } from '../../reports/loanMethodLabels';
import { buildLoanPortfolioTables, type PortfolioTable } from '../../reports/loanPortfolioTables';
import { fmtDate, fmtMoney, todayIso } from '../../utils';
import type { ToolTable } from '../toolLoop';

function moTaSoNgayConLai(daysLeft: number | null | undefined): string {
  if (daysLeft === null || daysLeft === undefined) return '—';
  if (daysLeft < 0) return `Quá hạn ${Math.abs(daysLeft)} ngày`;
  if (daysLeft === 0) return 'Đến hạn hôm nay';
  return `Còn ${daysLeft} ngày`;
}

export const TEN_CONG_CU_BAO_CAO = 'docTrungTamBaoCao';

export type PhanMucBaoCao = 'tat-ca' | 'thu-chi' | 'kqkd' | 'den-han' | 'danh-muc' | 'bao-cao-no' | 'thu-no-giai-ngan';

export const KHAI_BAO_CONG_CU_BAO_CAO = {
  name: TEN_CONG_CU_BAO_CAO,
  description:
    'Đọc số liệu thật từ trang Trung tâm báo cáo (/tools/reports, /hub/reports), gồm: Theo dõi đến hạn (kỳ due, KUNN, HĐTD, định giá TSBĐ), Danh mục đang vay & huy động, Báo cáo nợ (file nợ nhóm hằng tháng đã nạp: nhóm nợ, dư nợ, trích lập dự phòng, khách hàng chuyển nhóm giữa các tháng), Thu nợ giải ngân (file biến động dư nợ từng khoản vay hằng tháng: dư nợ đầu/cuối kỳ, giải ngân, thu nợ, tất toán, theo cán bộ quản lý) và bảng Kết quả kinh doanh (KQKD) đơn vị. Dùng công cụ này thay cho dữ liệu BCTC doanh nghiệp khi người dùng hỏi /reports, tình hình đơn vị, dư nợ đang vay, hồ sơ sắp đến hạn, nhóm nợ / nợ xấu / chuyển nhóm / dự phòng, giải ngân / thu nợ / tất toán trong tháng hoặc KQKD.',
  parameters: {
    type: 'OBJECT',
    properties: {
      phanMuc: {
        type: 'STRING',
        description:
          'Phần báo cáo cần đọc: "tat-ca" (mặc định), "thu-chi" (Báo cáo nhanh thu nhập và chi phí, lợi nhuận trước thuế, DPRR theo tháng và lũy kế năm. Dùng tuKhoa dạng YYYY-MM-DD để chọn ngày chốt, mặc định kỳ mới nhất), "kqkd" (Kết quả kinh doanh đơn vị), "den-han" (Theo dõi đến hạn), hoặc "danh-muc" (Danh mục đang vay & huy động), hoặc "bao-cao-no" (Báo cáo nợ nhóm: phân bố nhóm, nợ xấu, chuyển nhóm, dự phòng), hoặc "thu-no-giai-ngan" (Thu nợ giải ngân: giải ngân, thu nợ, tất toán, dư nợ đầu/cuối kỳ, theo cán bộ).',
      },
      tuKhoa: {
        type: 'STRING',
        description: 'Từ khóa tùy chọn để lọc theo tên khách hàng, mã CIF, số HĐ hoặc tên chỉ tiêu.',
      },
    },
  },
};

const MAX_ALERT_ROWS = 15;
const MAX_PORTFOLIO_ROWS = 15;
const MAX_PORTFOLIO_FILTERED_ROWS = 30;

const formatViNumber = (n: number, digits: number) =>
  n.toLocaleString('vi-VN', { minimumFractionDigits: digits, maximumFractionDigits: digits });

const chuanHoa = (v: unknown) => String(v ?? '').toLocaleLowerCase('vi').trim();

export function chonPhanMucBaoCao(raw: unknown): PhanMucBaoCao {
  const s = chuanHoa(raw);
  if (s === 'thu-chi' || s === 'kqkd' || s === 'den-han' || s === 'danh-muc' || s === 'bao-cao-no' || s === 'thu-no-giai-ngan' || s === 'tat-ca') return s;
  return 'tat-ca';
}

export function dinhDangKqkdChoAi(
  record: Awaited<ReturnType<typeof fetchKqkdSheetAPI>>,
  tuKhoa = ''
): string {
  const { updatedAt } = record;
  const sheet = reportingSheet(record.sheet);
  const cutoff = dated(sheet).at(-1)?.date;
  const kw = chuanHoa(tuKhoa);
  // Dòng đã ẩn trên bảng (vd Thu phí, Thu nhập lãi/dịch vụ) cũng không đưa cho AI.
  const shown = visibleRows(sheet);
  const rows = kw ? shown.filter(r => chuanHoa(r.label).includes(kw)) : shown;
  const lines: string[] = [
    `### Kết quả kinh doanh đơn vị — ${sheet.title}`,
    `Đơn vị: ${sheet.unitNote || 'Theo dòng'} | Cập nhật CSDL: ${updatedAt ? updatedAt.slice(0, 10) : 'Bảng mẫu (chưa lưu)'}`,
  ];
  if (rows.length === 0) {
    lines.push(`Không có chỉ tiêu nào khớp "${tuKhoa}".`);
    return lines.join('\n');
  }
  const columns = detailColumns(sheet);
  const headers = ['Chỉ tiêu', 'ĐVT', ...columns.map(c => c.label), 'Chênh lệch tuần này', 'Chênh lệch 3 tháng gần nhất'];
  lines.push(`| ${headers.join(' | ')} |`);
  lines.push(`| ${headers.map(() => '---').join(' | ')} |`);
  for (const r of rows) {
    const label = r.sub ? `↳ ${r.label}` : r.label;
    const cells = columns.map(c => formatKqkdNumber(cellValue(sheet, r, c), formatViNumber));
    for (const mode of ['week', 'month'] as const) {
      const points = changes(sheet, r, mode, cutoff);
      cells.push(points
        .map(p => `${p.from} → ${p.to}: ${p.delta}`).join('; ') || '—');
    }
    lines.push(`| ${[label, r.unit || '—', ...cells].join(' | ')} |`);
  }
  if (cutoff) lines.push(`Ngày chốt: ${cutoff}. Dấu "-" là thiếu số liệu, không phải 0. Kế hoạch năm áp dụng cho mọi kỳ cùng năm, kể cả khi thiếu thực hiện. GAP = kế hoạch trừ thực hiện. GAP âm là vượt kế hoạch. Không suy diễn ô trống.`);
  for (const col of columns) {
    if (col.kind !== 'gap') continue;
    const completion = gapCompletion(sheet, col.id).filter(point => rows.some(r => r.id === point.id));
    for (const p of completion) {
      lines.push(`${col.label} · ${p.label}: thực hiện ${formatKqkdNumber(p.actual, formatViNumber)}, hoàn thành ${formatViNumber(p.percent, 2)}%.`);
    }
  }
  return lines.join('\n');
}

export function dinhDangDenHanChoAi(snapshot: AlertSnapshot, tuKhoa = ''): string {
  const alerts = selectAlertRows(snapshot, { onlyGroup1: false, due: 'all', search: tuKhoa });
  const lines: string[] = [
    `### Theo dõi đến hạn (ngày mốc ${snapshot.today}${tuKhoa ? `, lọc: "${tuKhoa}"` : ''})`,
    `- Kỳ trả nợ đến/quá hạn: **${alerts.due.length}** | KUNN sắp đáo hạn: **${alerts.kunn.length}** | HĐTD sắp hết hạn: **${alerts.credit.length}** | Định giá TSBĐ sắp hết hạn: **${alerts.collateral.length}**`,
  ];

  const appendSection = <T>(title: string, items: T[], formatItem: (item: T) => string) => {
    if (items.length === 0) return;
    lines.push('', `**${title} (${items.length}):**`);
    items.slice(0, MAX_ALERT_ROWS).forEach((item, i) => lines.push(`${i + 1}. ${formatItem(item)}`));
    if (items.length > MAX_ALERT_ROWS) {
      lines.push(`*(Còn ${items.length - MAX_ALERT_ROWS} dòng nữa; truyền thêm \`tuKhoa\` để lọc chi tiết.)*`);
    }
  };

  appendSection('Kỳ due', alerts.due, r =>
    `${r.customer?.FullName || 'N/A'} (${r.customer?.CifKh || '—'}) | KUNN ${r.contract.ContractNumber} | Ngày due ${fmtDate(r.state.dueDateIso)} | ${moTaSoNgayConLai(r.state.daysLeft)} | Số tiền kỳ: ${fmtMoney(r.state.period?.TotalAmount ?? 0)}`
  );
  appendSection('KUNN đến hạn', alerts.kunn, r =>
    `${r.customer?.FullName || 'N/A'} (${r.customer?.CifKh || '—'}) | KUNN ${r.contract.ContractNumber} | Đáo hạn ${fmtDate(r.contract.KunnDueDate)} | ${moTaSoNgayConLai(r.daysLeft)}`
  );
  appendSection('HĐTD đến hạn', alerts.credit, r =>
    `${r.customer?.FullName || 'N/A'} (${r.customer?.CifKh || '—'}) | HĐTD ${r.masterNo} | Hết hạn ${fmtDate(r.endDateStr)} | ${moTaSoNgayConLai(r.daysLeft)}`
  );
  appendSection('Định giá TSBĐ sắp hết hạn', alerts.collateral, r =>
    `${r.customer?.FullName || 'N/A'} | ${r.collateral.AssetCode || 'TSBĐ'} (${r.collateral.Address || '—'}) | Hết hiệu lực ${fmtDate(r.expiryDateStr)} | ${moTaSoNgayConLai(r.daysLeft)}`
  );

  return lines.join('\n');
}

function dinhDangBangDanhMuc(table: PortfolioTable, tuKhoa: string): string {
  const kw = chuanHoa(tuKhoa);
  const matchingIndexes: number[] = [];
  table.rows.forEach((row, idx) => {
    if (!kw || row.some((cell, i) => {
      if (chuanHoa(cell.value).includes(kw)) return true;
      const header = table.columns[i].header;
      return header === 'Phương thức vay' &&
        (chuanHoa(shortLoanMethod(String(cell.value))).includes(kw) ||
          chuanHoa(fullLoanMethod(String(cell.value))).includes(kw));
    })) matchingIndexes.push(idx);
  });

  const totals = table.columns
    .map((col, idx) => {
      const sum = table.totals[idx];
      return col.sum && sum !== null ? `${col.header}: **${formatViNumber(sum, 0)}**` : null;
    })
    .filter(Boolean);

  const lines: string[] = [
    `#### ${table.title} (Tổng: ${table.rows.length} dòng${kw ? `, khớp "${tuKhoa}": ${matchingIndexes.length}` : ''})`,
  ];
  if (totals.length > 0) lines.push(`- Tổng cộng toàn bảng: ${totals.join(' | ')}`);

  if (matchingIndexes.length === 0) return lines.join('\n');
  if (table.id === 'secured') {
    lines.push('HMTD = Hạn mức tín dụng. Từng lần = Cho vay từng lần. Hiện HĐTD trên từng dòng GNN. Chỉ rút gọn số GNN khi trình bày, đối chiếu bằng số đầy đủ.');
    lines.push('KUNN và TSBĐ là hai danh sách độc lập theo khách hàng. Chỉ tra liên kết trong bảng Chi tiết KUNN – TSBĐ.');
  }
  if (!kw && table.id === 'matrix') {
    lines.push('*(Bảng tách chi tiết từng TSBĐ theo KUNN; truyền `tuKhoa` nếu cần xem chi tiết một khách hàng/tài sản cụ thể.)*');
    return lines.join('\n');
  }

  const limit = kw ? MAX_PORTFOLIO_FILTERED_ROWS : MAX_PORTFOLIO_ROWS;
  const shown = matchingIndexes.slice(0, limit);
  lines.push(`| ${table.columns.map(c => c.header).join(' | ')} |`);
  lines.push(`| ${table.columns.map(() => '---').join(' | ')} |`);
  for (const idx of shown) {
    const row = table.rows[idx].map((cell, colIdx) => {
      const col = table.columns[colIdx];
      if (typeof cell.value === 'number' && (col.kind === 'money' || col.kind === 'amount')) {
        return formatViNumber(cell.value, 0);
      }
      if (col.header === 'Phương thức vay') return shortLoanMethod(String(cell.value)).replace(/\|/g, '/');
      return String(cell.value ?? '—').replace(/\|/g, '/');
    });
    lines.push(`| ${row.join(' | ')} |`);
  }
  if (matchingIndexes.length > shown.length) {
    lines.push(`*(Đang hiển thị ${shown.length}/${matchingIndexes.length} dòng; truyền \`tuKhoa\` để lọc sâu theo tên KH/CIF/số HĐ.)*`);
  }
  return lines.join('\n');
}

export function dinhDangDanhMucChoAi(snapshot: AlertSnapshot, tuKhoa = ''): string {
  const tables = buildLoanPortfolioTables({ ...snapshot, todayStr: snapshot.today }, 'all');
  const lines = [`### Danh mục đang vay & huy động (ngày ${snapshot.today}${tuKhoa ? `, lọc: "${tuKhoa}"` : ''})`];
  for (const table of tables) {
    lines.push('', dinhDangBangDanhMuc(table, tuKhoa));
  }
  return lines.join('\n');
}

export interface BaoCaoToolDeps {
  canReadReports: boolean;
  today?: () => string;
  fetchKqkd?: () => ReturnType<typeof fetchKqkdSheetAPI>;
  loadAlerts?: (today: string) => Promise<AlertSnapshot>;
  fetchDebtReports?: () => Promise<DebtReport[]>;
  fetchDisbursementReports?: () => Promise<DisbursementReport[]>;
  fetchLoanOfficers?: () => Promise<OfficerNames>;
}

export function taoCongCuDocBaoCao(deps: BaoCaoToolDeps): ToolTable {
  const getToday = deps.today ?? todayIso;
  const getKqkd = deps.fetchKqkd ?? fetchKqkdSheetAPI;

  const getDebt = deps.fetchDebtReports ?? fetchDebtReportsAPI;
  const getDisbursement = deps.fetchDisbursementReports ?? fetchDisbursementReportsAPI;
  const getOfficers = deps.fetchLoanOfficers ?? fetchLoanOfficersAPI;

  return {
    [TEN_CONG_CU_BAO_CAO]: async (args) => {
      if (!deps.canReadReports) {
        return {
          khongCoQuyen: 'Tài khoản hiện tại chưa được cấp quyền module xem Trung tâm báo cáo (/tools/reports).',
        };
      }
      const phanMuc = chonPhanMucBaoCao(args.phanMuc);
      const tuKhoa = typeof args.tuKhoa === 'string' ? args.tuKhoa.trim() : '';

      const canKqkd = phanMuc === 'tat-ca' || phanMuc === 'kqkd' || phanMuc === 'thu-chi';
      const canAlerts = phanMuc === 'tat-ca' || phanMuc === 'den-han';
      const canPortfolio = phanMuc === 'tat-ca' || phanMuc === 'danh-muc';
      const getAlerts = deps.loadAlerts ?? ((today: string) => loadAlertSnapshot(today, undefined, canPortfolio));
      const canDebt = phanMuc === 'tat-ca' || phanMuc === 'bao-cao-no';
      const canDisbursement = phanMuc === 'tat-ca' || phanMuc === 'thu-no-giai-ngan';

      const wrap = <T,>(p: Promise<T>) => p.then(data => ({ ok: true as const, data })).catch(err => ({ ok: false as const, error: err instanceof Error ? err.message : String(err) }));
      const [kqkdRes, snapshotRes, debtRes, disbursementRes] = await Promise.all([
        canKqkd
          ? getKqkd().then(r => ({ ok: true as const, data: r })).catch(err => ({ ok: false as const, error: err instanceof Error ? err.message : String(err) }))
          : Promise.resolve(null),
        canAlerts || canPortfolio
          ? getAlerts(getToday()).then(r => ({ ok: true as const, data: r })).catch(err => ({ ok: false as const, error: err instanceof Error ? err.message : String(err) }))
          : Promise.resolve(null),
        canDebt ? wrap(getDebt()) : Promise.resolve(null),
        // Không đọc được danh mục cán bộ thì vẫn trả báo cáo, chỉ hiện mã thay tên.
        canDisbursement
          ? wrap(Promise.all([getDisbursement(), getOfficers().catch(() => ({}))]))
          : Promise.resolve(null),
      ]);

      const parts: string[] = [];
      if (canAlerts) {
        if (snapshotRes?.ok) parts.push(dinhDangDenHanChoAi(snapshotRes.data, tuKhoa));
        else if (snapshotRes) parts.push(`Lỗi nạp Theo dõi đến hạn: ${snapshotRes.error}`);
      }
      if (canPortfolio) {
        if (snapshotRes?.ok) parts.push(dinhDangDanhMucChoAi(snapshotRes.data, tuKhoa));
        else if (snapshotRes && !canAlerts) parts.push(`Lỗi nạp Danh mục đang vay: ${snapshotRes.error}`);
      }
      if (canDebt) {
        if (debtRes?.ok) parts.push(dinhDangBaoCaoNoChoAi(debtRes.data, tuKhoa));
        else if (debtRes) parts.push(`Lỗi nạp Báo cáo nợ: ${debtRes.error}`);
      }
      if (canDisbursement) {
        if (disbursementRes?.ok) parts.push(dinhDangThuNoGiaiNganChoAi(disbursementRes.data[0], tuKhoa, disbursementRes.data[1]));
        else if (disbursementRes) parts.push(`Lỗi nạp Thu nợ giải ngân: ${disbursementRes.error}`);
      }
      if (canKqkd) {
        if (kqkdRes?.ok) {
          const reports = kqkdRes.data.sheet.incomeReports;
          if (phanMuc === 'thu-chi') parts.push(incomeText(reports, /^\d{4}-\d{2}-\d{2}$/.test(tuKhoa) ? tuKhoa : ''));
          else {
            parts.push(dinhDangKqkdChoAi(kqkdRes.data, tuKhoa));
            if (reports?.length) parts.push('Ngày chốt thu nhập và chi phí (thu-chi): ' + [...new Set(reports.map(r => r.day))].join(', '));
          }
        }
        else if (kqkdRes) parts.push(`Lỗi nạp Kết quả kinh doanh (KQKD): ${kqkdRes.error}`);
      }

      return {
        trang: '/tools/reports',
        phanMuc,
        noiDung: parts.join('\n\n'),
      };
    },
  };
}
