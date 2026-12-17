import { dateBucket } from '../loanTracking/management';
import { todayIso } from '../utils';
import { importDateLabel, type KqkdImportFile } from './importFiles';

export function depositReply(report: Extract<KqkdImportFile, { kind: 'deposit' }>, today = todayIso(), crm?: { created: number; pending: number } | string) {
  const rows = report.accounts ?? [];
  const amount = (value: number) => value.toLocaleString('vi-VN') + ' đồng';
  const buckets = rows.map(row => dateBucket(row.maturity, today));
  const counts = ['due', 'five', 'fifteen', 'thirty'].map(key => buckets.filter(bucket => bucket === key).length);
  return [
    'Đã cập nhật hai báo cáo ngày ' + importDateLabel(report.day) + '.',
    '**KQKD** · Huy động ' + amount(report.total) + ', CASA ' + amount(report.casaAverage) + '.',
    '**Huy động** · ' + rows.length + ' tài khoản FIXDEP của ' + report.customerCifs?.length +
      ' khách hàng, tổng số dư ' + amount(rows.reduce((sum, row) => sum + row.balance, 0)) + '.',
    typeof crm === 'string' ? 'Chưa đọc được kết quả đối chiếu CRM. ' + crm
      : crm ? '**CRM** · Đã thêm ' + crm.created + ' khách hàng mới.' +
        (crm.pending ? ' Có ' + crm.pending + ' CIF chưa khớp hồ sơ. Số dư đã được tính đủ.' : '') : '',
    'Đáo hạn tính đến ' + importDateLabel(today) + ' · Đến hoặc quá hạn ' + counts[0] +
      ', còn 1–5 ngày ' + counts[1] + ', 6–15 ngày ' + counts[2] + ', 16–30 ngày ' + counts[3] + '.',
    rows.some(row => !row.maturity) ? rows.filter(row => !row.maturity).length + ' tài khoản thiếu ngày đáo hạn.' : '',
  ].filter(Boolean).join('\n\n');
}
