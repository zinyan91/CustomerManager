import type { KqkdSheet } from '../../types/businessResult';
import { detailColumns } from './comparison';
import { resultOverview } from './resultOverview';

export const previewDates = ['2026-12-17', '2026-12-16', '2026-12-15'];
const days = ['2026-09-30', '2026-10-31', '2026-11-30', '2026-12-11', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'];
const samples: [string, string, string, number, number[]][] = [
  ['huyDong', 'Huy động', 'tỷ đồng', 18000, [16202, 16580, 16801.4, 16792, 16801.4, 16815.9, 16858.3, 16853.2]],
  ['duNo', 'Dư nợ', 'tỷ đồng', 9600, [8280, 8492, 8456.5, 8437.6, 8424.2, 8422.8, 8421.5, 8416.9]],
  ['casa', 'CASA bình quân', 'tỷ đồng', 2500, [2021, 2156, 2144, 2190, 2197, 2193.4, 2203.9, 2214.6]],
  ['the', 'Thẻ tín dụng', 'thẻ', 1500, [1178, 1240, 1296, 1300, 1303, 1321, 1323, 1326]],
  ['soKh', 'Số lượng khách hàng', 'KH', 6000, [4960, 5120, 5360, 5400, 5412, 5434, 5434, 5451]],
  ['baoHiem', 'BHNT / PNT', 'triệu đồng', 1200, [634, 700, 881, 935, 958, 970, 1002, 1020]],
  ['thuPhiSoDep', 'Phí tài khoản số đẹp', 'triệu đồng', 60, [38, 43, 50, 51, 51.4, 51.7, 51.7, 52.3]],
  ['toi', 'Tổng thu nhập', 'tỷ đồng', 420, [310, 333, 369, 386, 391, 395.2, 394.6, 401.9]],
];

export function previewResults(date: string) {
  const periods = days.filter(day => day <= date);
  const sheet: KqkdSheet = {
    title: 'Kết quả kinh doanh', subtitle: '', unitNote: '',
    columns: [
      ...periods.map(id => ({ id, kind: 'value' as const, label: id.split('-').reverse().join('/') })),
      { id: 'plan', label: 'KH năm', kind: 'value' },
      { id: 'gap', label: 'GAP năm', kind: 'gap', plan: 'plan' },
    ],
    rows: samples.map(([id, label, unit, plan, series]) => ({
      id, label, unit, sub: false, cumulative: false,
      values: { plan, ...Object.fromEntries(periods.map((day, i) => [day, series[i]])) },
    })),
  };
  return { ...resultOverview(sheet, date), columns: detailColumns(sheet) };
}
