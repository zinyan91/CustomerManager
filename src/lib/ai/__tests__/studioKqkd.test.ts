import { expect, it } from 'vitest';
import { previewResults } from '../../businessResult/previewResults';
import { kqkdRequest, renderKqkd } from '../studioKqkd';

const q = 'Tra cứu KQKD của phòng ngày 17/12/2026, báo cáo dư nợ và huy động cuối kỳ. Ghi rõ thực hiện, kế hoạch, tỷ lệ hoàn thành và còn thiếu theo tỷ đồng, giữ 3 chữ số thập phân cho số tiền. Không nêu khách hàng.';
it('nhận đúng ngày và phạm vi', () => {
  expect(kqkdRequest(q)).toEqual({ date: '2026-12-17', ids: ['duNo', 'huyDong'] });
  expect(kqkdRequest('Báo cáo KQKD dư nợ mới nhất')?.ids).toEqual(['duNo']);
});
it.each(['theo cán bộ', 'so với 16/12/2026', 'phân tích nguyên nhân', 'và nợ xấu', 'tháng 10', 'xuất Excel'])('giữ yêu cầu bổ sung %s cho mô hình', extra => {
  expect(kqkdRequest(q + ' ' + extra)).toBeNull();
});
it('giữ số 0, tính đúng tiền và không tự thay ngày', () => {
  const { sheet } = previewResults('2026-12-17');
  const request = kqkdRequest(q)!;
  Object.assign(sheet.rows[1].values, { plan: 200, '2026-12-17': 0 });
  expect(renderKqkd(sheet, request, 'detail')).toContain('0,000 | 200,000 | 0,00% | 200,000');
  expect(renderKqkd(sheet, { ...request, date: '2026-12-22' }, 'auto')).toContain('Chưa có');
  sheet.rows[1].hidden = true;
  expect(renderKqkd(sheet, request, 'summary')).not.toContain('200,000');
});
