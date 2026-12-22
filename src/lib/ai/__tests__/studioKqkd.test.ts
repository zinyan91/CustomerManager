import { expect, it } from 'vitest';
import { previewResults } from '../../businessResult/previewResults';
import { kqkdRequest, renderKqkd } from '../studioKqkd';
import { completionBars } from '../reportChart';

it('nhận yêu cầu định hướng kinh doanh, xử lý mức vượt kế hoạch và bỏ ô thiếu', () => {
  expect(kqkdRequest('Phân tích KQKD dư nợ và huy động, vẽ biểu đồ và đề xuất định hướng kinh doanh')?.analysis).toBe(true);
  const bars = completionBars(['Chỉ tiêu', 'Hoàn thành'], [['A', '0%'], ['B', '125,00%'], ['C', '—']]);
  expect(bars.map(b => b.width)).toEqual([0, 100]);
  expect(bars[1].target).toBe(80);
});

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
  expect(renderKqkd(sheet, request, 'detail').text).toContain('Tháng trước (30/11/2026)');
  Object.assign(sheet.rows[1].values, { plan: 200, '2026-12-17': 0 });
  expect(renderKqkd(sheet, request, 'detail').text).toContain('0,000 | 200,000 | 0,00% | 200,000');
  expect(renderKqkd(sheet, { ...request, date: '2026-12-22' }, 'auto')).toMatchObject({ ready: false, text: expect.stringContaining('Chưa có') });
  sheet.rows[1].hidden = true;
  expect(renderKqkd(sheet, request, 'summary').ready).toBe(false);
});
