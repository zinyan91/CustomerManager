import { fetchKqkdSheetAPI } from '../../api/businessResultApi';
import { fetchDebtReportsAPI } from '../../api/debtReportApi';
import { fetchDisbursementReportsAPI } from '../../api/disbursementReportApi';
import { fetchLoanTrackingPeriods, fetchLoanTrackingRows } from '../../api/loanTrackingApi';
import { businessTrends, incomeTrends } from '../../reports/businessTrends';
import { compareMeasures, selectPeriods, type Measure } from '../../reports/compareMeasures';
import { debtMeasures, flowMeasures, loanMeasures } from '../../reports/creditMeasures';
import { foldSearch } from '../../textFold';
import type { ToolTable } from '../toolLoop';

const sources = ['tong-hop','kqkd','thu-chi','no-nhom','thu-no-giai-ngan','khoan-vay'];
export const trendDeclaration = {
  name: 'phanTichBaoCao',
  description: 'So sánh số liệu đơn vị ở mọi màn hình. Tìm tăng giảm, chênh lệch, thiếu hụt kế hoạch, lãi suất và xu hướng rủi ro. Không phụ thuộc tab đang mở.',
  parameters: { type: 'OBJECT', properties: {
    baoCao: { type: 'STRING', enum: sources, description: 'Mặc định tong-hop. khoan-vay gồm cả lãi suất.' },
    cacKy: { type: 'ARRAY', items: { type: 'STRING' }, description: 'YYYY-MM hoặc YYYY-MM-DD. Tháng lấy ngày chốt cuối có dữ liệu. Mặc định hai tháng đã lưu gần nhất.' },
    tuKhoa: { type: 'STRING', description: 'KQKD hoặc thu chi: tên chỉ tiêu. Nợ nhóm, giải ngân, khoản vay: tên hoặc mã khách hàng. Bỏ trống khi hỏi tổng hợp.' },
  } },
};

async function creditTrends(source: string, periods: string[], keyword: string, today: string) {
  const series = new Map<string, Measure[]>();
  const matches = (row: { customerName: string; customerCode: string }) =>
    !keyword || row.customerCode === keyword || foldSearch(row.customerName).includes(keyword);
  const reports = source === 'no-nhom' ? await fetchDebtReportsAPI()
    : source === 'thu-no-giai-ngan' ? await fetchDisbursementReportsAPI() : await fetchLoanTrackingPeriods();
  const days = reports.map(r => r.period).filter(day => day <= today).sort();
  const selected = selectPeriods(days, periods);
  for (const { day } of selected) {
    if (!day) continue;
    const report = reports.find(r => r.period === day)!;
    if (!('rows' in report)) series.set(day, loanMeasures((await fetchLoanTrackingRows(day)).filter(matches)));
    else if (report.rows.length && 'totalDebt' in report.rows[0]) {
      series.set(day, debtMeasures(report.rows.filter(row => 'totalDebt' in row).filter(matches)));
    } else {
      series.set(day, flowMeasures(report.rows.filter(row => 'disbursed' in row).filter(matches)));
    }
  }
  return { ngayCoDuLieu: days, dienBien: compareMeasures(selected, series) };
}

export function trendTools(allowed: boolean, today: string, hints: string[] = []): ToolTable {
  if (!allowed) return {};
  return {
    [trendDeclaration.name]: async ({ baoCao = 'tong-hop', cacKy = hints, tuKhoa = '' }) => {
      if (typeof baoCao !== 'string' || !sources.includes(baoCao)) return { loi: 'Chưa xác định được báo cáo.' };
      if (!Array.isArray(cacKy) || cacKy.some(p => typeof p !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])(-\d{2})?$/.test(p)))
        return { loi: 'Cần danh sách kỳ YYYY-MM hoặc YYYY-MM-DD.' };
      const query = foldSearch(String(tuKhoa));
      const requested = baoCao === 'tong-hop' ? sources.slice(1) : [baoCao];
      const business = requested.some(s => s === 'kqkd' || s === 'thu-chi') ? fetchKqkdSheetAPI() : undefined;
      const results = await Promise.all(requested.map(async source => {
        try {
          if (business && (source === 'kqkd' || source === 'thu-chi')) {
            const { sheet, version } = await business;
            if (version === null) return [source, { chuaLuu: true }];
            return [source, source === 'kqkd' ? businessTrends(sheet, cacKy, query, today)
              : incomeTrends((sheet.incomeReports ?? []).filter(report => report.day <= today), cacKy, query)];
          }
          return [source, await creditTrends(source, cacKy, query, today)];
        } catch (err) {
          return [source, { loi: err instanceof Error ? err.message : String(err) }];
        }
      }));
      return Object.fromEntries(results);
    },
  };
}
