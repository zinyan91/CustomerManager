import { can, type AppRole, type Capability } from './permissions';

const pages = [
  { id: 'department', label: 'Tổng quan phòng', path: '/dashboard', capability: 'department.dashboard' },
  { id: 'team', label: 'Team & KPI', path: '/team-kpi', capability: 'department.dashboard' },
  { id: 'center', label: 'Trung tâm báo cáo', path: '/hub/reports', capability: 'department.dashboard' },
  { id: 'kpi', label: 'Dữ liệu KPI', path: '/admin/kpi', capability: 'team.manage' },
  { id: 'business', label: 'Nhân sự kinh doanh', path: '/admin/business', capability: 'user.manage' },
  { id: 'transactions', label: 'Nhân sự quầy', path: '/admin/transactions', capability: 'user.manage' },
] as const satisfies readonly { id: string; label: string; path: string; capability: Capability }[];

export type ReportPage = typeof pages[number];

export function reportPages(role: AppRole | null) {
  if (!can(role, 'department.dashboard')) return [];
  return pages.filter(page => can(role, page.capability));
}
