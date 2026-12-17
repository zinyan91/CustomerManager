export type ReportTab = 'huy-dong' | 'alerts' | 'portfolio' | 'debt' | 'disbursement' | 'kqkd' | 'thu-chi' | 'loan-tracking';

export const reportTabs = [
  { id: 'kqkd', label: 'Báo cáo nhanh kinh doanh', tone: 'accent' },
  { id: 'huy-dong', label: 'Báo cáo huy động', tone: 'pos' },
  { id: 'thu-chi', label: 'Thu nhập và chi phí', tone: 'pos' },
  { id: 'debt', label: 'Báo cáo nợ', tone: 'neg' },
  { id: 'portfolio', label: 'Danh mục đang vay', tone: 'cust' },
  { id: 'disbursement', label: 'Thu nợ giải ngân', tone: 'pos' },
  { id: 'loan-tracking', label: 'Theo dõi khoản vay và lãi suất', tone: 'collateral' },
  { id: 'alerts', label: 'Theo dõi đến hạn', tone: 'warn' },
] as const;

export function selectedReport(requested: string | null, tracking = true): ReportTab {
  if (requested === 'summary') return 'debt';
  return reportTabs.find(item => item.id === requested && (tracking || item.id !== 'loan-tracking'))?.id ?? 'kqkd';
}
