import { studioPath } from './ai/studio';
import { can, type AppRole, type Capability } from './permissions';

const pages = [
  { id: 'department', label: 'Tổng quan phòng', path: '/dashboard', capability: 'department.dashboard' },
  { id: 'studio', label: 'AI Studio', path: studioPath, capability: 'department.dashboard' },
  { id: 'team', label: 'Team & KPI', path: '/team-kpi', capability: 'department.dashboard' },
  { id: 'progress', label: 'Báo cáo tiến độ', path: '/loan-progress', capability: 'department.dashboard' },
  { id: 'center', label: 'Trung tâm báo cáo', path: '/hub/reports', capability: 'department.dashboard' },
  { id: 'kpi', label: 'KPI team', path: '/admin/kpi', capability: 'report.editAll' },
  { id: 'rbo', label: 'Tra cứu KPI RBO', path: '/admin/kpi/rbo', capability: 'report.editAll' },
  { id: 'business', label: 'Nhân sự kinh doanh', path: '/admin/business', capability: 'report.editAll' },
  { id: 'transactions', label: 'Nhân sự quầy', path: '/admin/transactions', capability: 'report.editAll' },
  { id: 'admin', label: 'Quản trị', path: '/admin', capability: 'user.manage' },
  { id: 'chat', label: 'Chat nội bộ', path: '/chat', capability: 'department.dashboard' },
] as const satisfies readonly { id: string; label: string; path: string; capability: Capability }[];

export type ReportPage = typeof pages[number];

export function reportPages(role: AppRole | null) {
  if (!can(role, 'department.dashboard')) return [];
  return pages.filter(page => can(role, page.capability));
}
