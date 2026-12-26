import { expect, it } from 'vitest';
import { dashboardAnswer, asksDashboard } from '../dashboardAnswer';

it('đọc đúng năm thẻ và không loại giá trị 0', () => {
  const answer = dashboardAnswer({ customers: 7, debt: 1234500000, collateral: 2000000000,
    cards: 0, alerts: 3, group1: true, date: '26/12/2026' });
  for (const value of ['7 khách hàng', '1,23 tỷ', '2,00 tỷ', '0 thẻ', '3 hạng mục', 'nhóm 1', '26/12/2026']) {
    expect(answer).toContain(value);
  }
});

it.each(['Theo dashboard Tổng quan CRM hiện tại, tổng số khách hàng, tổng quy mô dư nợ, tổng giá trị TSĐB, số thẻ tín dụng và số hạng mục cảnh báo tới hạn là bao nhiêu?',
  'Các thông số báo cáo tổng quan CRM', 'dashboard có bao nhiêu KH?', 'Tổng giá trị TSĐB trên trang tổng quan'])('%s', text => {
  expect(asksDashboard(text)).toBe(true);
});

it.each(['Dư nợ KQKD', 'Tổng quan dư nợ tháng trước', 'So sánh dashboard với danh mục đang vay',
  'Dashboard KPI phòng', 'Cách tính dư nợ dashboard', 'Tổng quan CRM năm 2025', 'Báo cáo tổng quan doanh nghiệp'])('%s', text => {
  expect(asksDashboard(text)).toBe(false);
});
