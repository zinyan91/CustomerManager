import type { LoanTrackingRow } from '../../types/loanTracking';
import { foldSearch } from '../textFold';
import { normalizeCif } from './management';

const dateLabel = (date: string) => date.split('-').reverse().join('/');

export function monthlyPaymentReply(question: string, rows: LoanTrackingRow[], today: string) {
  const query = ' ' + foldSearch(question).replace(/[^a-z0-9 ]/g, ' ') + ' ';
  if (!/ (dong|tra|nop|thanh toan) (tien|lai|no|goc|thang)/.test(query) || !query.includes(' thang nay ')) return;
  const matches = rows.filter(row => {
    const name = foldSearch(row.customerName);
    return (name && query.includes(' ' + name + ' ')) || query.includes(' ' + row.customerCode + ' ');
  });
  const cifs = new Set(matches.map(row => normalizeCif(row.customerCode)));
  if (!cifs.size && !/ (da|chua) /.test(query)) return;
  if (!cifs.size) return 'Không tìm thấy tên hoặc CIF khớp trong báo cáo khoản vay mới nhất. Bạn cho mình biết CIF của khách hàng được không?';
  if (cifs.size > 1) return 'Có nhiều khách hàng khớp. Bạn muốn tra CIF nào?';
  const loans = rows.filter(row => cifs.has(normalizeCif(row.customerCode)));
  const { customerName, cutoff } = loans[0];
  const month = today.slice(0, 7);
  const paid = loans.filter(r => r.paidDate?.startsWith(month) && r.paidDate <= (cutoff ?? today));
  const dates = [...new Set(paid.map(r => dateLabel(r.paidDate!)))].sort();
  const next = [...new Set(loans.map(r => r.nextDueDate))];
  const lines = [
    customerName + (cutoff ? ' · Số liệu đến ' + dateLabel(cutoff) : ' · Chưa xác định ngày chốt'),
    paid.length ? 'Có ghi nhận thanh toán ngày ' + dates.join(', ') + ' trên ' + paid.length + '/' + loans.length + ' khoản vay.'
      : 'Chưa có ngày thanh toán trong tháng này trên báo cáo. Chưa thể kết luận khách chưa đóng tiền.',
  ];
  if (loans.every(r => r.overdueInterest === 0)) lines.push('Lãi quá hạn bằng 0.');
  if (next.length === 1 && next[0]) lines.push('Kỳ tiếp theo ngày ' + dateLabel(next[0]) + '.');
  lines.push('Cần đối chiếu lịch trả nợ và giao dịch thu gốc, lãi để xác nhận đã đóng đủ.');
  return lines.join('\n\n');
}
