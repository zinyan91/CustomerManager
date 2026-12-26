import { foldSearch } from '../textFold';
import { fmtDecimals } from '../utils';

export interface DashboardTotals {
  customers: number;
  debt: number;
  collateral: number;
  cards: number;
  alerts: number;
  group1: boolean;
  date: string;
}

export function asksDashboard(question: string) {
  const text = foldSearch(question);
  return /\b(dashboard|tong quan crm|trang tong quan|ban lam viec)\b/.test(text)
    && /\b(kh|khach hang|du no|tsdb|tsbd|tai san|the tin dung|canh bao|chi tieu|thong so|so lieu|quy mo)\b/.test(text)
    && !/\b(kqkd|ket qua kinh doanh|kpi phong|danh muc|so sanh|cach tinh|vi sao|tai sao|phan tich|theo nhom|chi tiet|hom qua|tuan|thang|quy(?! mo)|nam|20\d\d|ky truoc|du bao|cap nhat vao|xoa|sua)\b/.test(text);
}

export function dashboardAnswer(data: DashboardTotals) {
  const money = (amount: number) => `${fmtDecimals(amount / 1e9, 2)} tỷ đồng (${amount.toLocaleString('vi-VN')} đồng)`;
  return [
    `**Tổng quan CRM** · /dashboard · ${data.date}`,
    '',
    `- Tổng số khách hàng đang làm việc: ${data.customers} khách hàng`,
    `- Tổng quy mô dư nợ: ${money(data.debt)}`,
    `- Tổng giá trị TSĐB: ${money(data.collateral)}`,
    `- Thẻ tín dụng: ${data.cards} thẻ`,
    `- Cảnh báo tới hạn${data.group1 ? ' (chỉ nhóm 1)' : ''}: ${data.alerts} hạng mục`,
  ].join('\n');
}
