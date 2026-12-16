import { NAV_ITEMS, type ScreenId, type NavItem } from './navigation';
import { HUB_TASKS } from './hubTasks';
import { canOpenPath, canOpenScreen, type ModuleId } from './modules';
import { parseCustomerPath, screenPathFor } from './customerRoutes';
import { screenIdOfPath } from './routes';
import {
  BarChart3, Boxes, Calculator, ClipboardList, Database, FileSignature, FolderArchive, Landmark, LayoutDashboard,
  Newspaper, Receipt, Settings, ShieldCheck, TrendingUp, Users, UsersRound,
} from 'lucide-react';
import { ADMIN_NAV } from './adminNav';

export const WORKSPACE_SECTIONS = [
  { id: 'overview', label: 'Tổng quan', items: ['dashboard', 'team-kpi', 'kpi-forecast', 'loan-progress', 'reports'] },
  { id: 'reports', label: 'Trung tâm báo cáo', items: ['reports'] },
  { id: 'credit', label: 'Tín dụng', items: ['customers', 'loans', 'credit-contracts', 'collaterals', 'mortgage-contracts', 'savings-pledge', 'disbursement', 'credit-cards', 'post-loan'] },
  { id: 'finance', label: 'Phân tích', items: ['business-plan', 'corporate-financial', 'toi'] },
  { id: 'calculators', label: 'Công cụ tính toán', items: ['calculators'] },
  { id: 'documents', label: 'Hồ sơ chứng từ', items: ['templates'] },
  { id: 'dispatch', label: 'Quản lý văn thư', items: ['dispatches'] },
  { id: 'storage', label: 'Kho lưu trữ', items: ['storage'] },
  { id: 'retail', label: 'Dự toán', items: ['inventory', 'estimate', 'shopping-checklist', 'retail-invoice', 'purchase-statement'] },
  { id: 'reference', label: 'Tra cứu', items: ['mdsdv', 'card-policies', 'service-fees', 'blog', 'rate-quote', 'cof', 'quiz-bank'] },
  { id: 'admin', label: 'Quản trị', items: ['admin', ...ADMIN_NAV.filter(item => item.id !== 'overview').map(item => `admin-${item.id}`)] },
  { id: 'system', label: 'Cài đặt', items: ['settings'] },
] as const;

export type WorkspaceSectionId = typeof WORKSPACE_SECTIONS[number]['id'];

export const WORKSPACE_SECTION_ICONS: Record<WorkspaceSectionId, NavItem['icon']> = {
  overview: LayoutDashboard, reports: BarChart3, credit: Users, finance: TrendingUp, documents: FileSignature, dispatch: FolderArchive,
  calculators: Calculator,
  storage: Database, retail: Boxes, reference: Landmark, admin: ShieldCheck, system: Settings,
};

export interface WorkspaceItem {
  id: string;
  screenId: ScreenId;
  path: string;
  icon: NavItem['icon'];
  labelKey?: NavItem['labelKey'];
  label?: string;
  keywords: string[];
  adminOnly?: boolean;
  newTab?: boolean;
  task?: boolean;
  preview?: boolean;
}

const WORKSPACE_ITEMS: WorkspaceItem[] = [
  {
    id:'loan-progress', screenId:'dashboard', path:'/loan-progress',
    icon:ClipboardList, label:'Báo cáo tiến độ', keywords:['tiến độ','hồ sơ','báo cáo'],task:true,
  },
  {
    id: 'team-kpi', screenId: 'dashboard' as const, path: '/team-kpi',
    icon: UsersRound, label: 'Team & KPI', keywords: ['team', 'kpi', 'leader', 'RBO', 'SRBO'],
    task: true,
  },
  {
    id: 'kpi-forecast', screenId: 'dashboard' as const, path: '/kpi-forecast',
    icon: Calculator, label: 'Dự báo KPI', keywords: ['dự báo', 'kpi', 'RBO', 'CSO', 'thưởng', 'đợt', 'bứt phá', 'điểm thưởng', 'PFC', '3175'],
    task: true,
  },
  {
    id: 'service-fees', screenId: 'service-fees' as const, path: '/reference/service-fees',
    icon: Receipt, label: 'Biểu phí dịch vụ', keywords: ['biểu phí', 'dịch vụ', '2932', 'sms', 'charge code', 'số đẹp', 'bảo lãnh'],
    task: true,
  },
  {
    id: 'blog', screenId: 'blog' as const, path: '/reference/blog',
    icon: Newspaper, label: 'Blog nghiệp vụ', keywords: ['blog', 'bài viết', 'báo cáo', 'so sánh', 'đối soát', '192', 'tsbđ'],
    task: true,
  },
  ...NAV_ITEMS.map(item => ({
    ...item, screenId: item.id,
    ...(item.id === 'admin' ? { labelKey: undefined, label: 'Tổng quan' } : {}),
  })),
  ...ADMIN_NAV.filter(item => item.id !== 'overview').map(item => ({
    id: `admin-${item.id}`, screenId: 'admin' as const, path: item.path,
    icon: item.icon, label: item.label, keywords: [item.label], task: true, adminOnly: true,
  })),
  ...HUB_TASKS
    .filter(task => !NAV_ITEMS.some(item => item.id === task.id))
    .map(task => ({
      id: task.id,
      screenId: screenIdOfPath(task.path)!,
      path: task.path,
      icon: task.icon,
      label: task.shortName,
      keywords: task.keywords,
      task: true,
    })),
];

export interface WorkspaceSection {
  id: WorkspaceSectionId;
  label: string;
  items: WorkspaceItem[];
}

export function workspaceItemOfPath(pathname: string): WorkspaceItem | undefined {
  const clean = pathname.split(/[?#]/)[0].replace(/\/+$/, '') || '/dashboard';
  const scoped = parseCustomerPath(clean);
  if (scoped?.screen === 'credit-contracts' || clean === '/credit-contracts') {
    return WORKSPACE_ITEMS.find(item => item.id === 'loans');
  }
  const exact = WORKSPACE_ITEMS.find(item => item.path === clean);
  if (exact) return exact;
  if (clean.startsWith('/admin/')) {
    return WORKSPACE_ITEMS.find(item => item.id === 'admin-users' && clean.startsWith(`${item.path}/`))
      ?? WORKSPACE_ITEMS.find(item => item.id === 'admin');
  }
  const screenId = scoped ? scoped.screen === 'profile' ? 'customers' : scoped.screen : screenIdOfPath(clean);
  return WORKSPACE_ITEMS.find(item => item.screenId === screenId && !item.task)
    ?? WORKSPACE_ITEMS.find(item => item.screenId === screenId);
}

export function workspaceSectionOfPath(pathname: string, canViewDepartment = false): WorkspaceSectionId | undefined {
  const item = workspaceItemOfPath(pathname);
  if (item?.id === 'reports') return canViewDepartment ? 'reports' : 'overview';
  return item ? WORKSPACE_SECTIONS.find(section => (section.items as readonly string[]).includes(item.id))?.id : undefined;
}

export function visibleWorkspaceSections(
  allowed: readonly ModuleId[], isMasterAdmin: boolean, canViewDepartment = isMasterAdmin, disabled: readonly string[] = [],
): WorkspaceSection[] {
  return WORKSPACE_SECTIONS.map(section => ({
    id: section.id,
    label: section.label,
    items: section.items
      .filter(id => id !== 'reports' || (section.id === 'reports') === canViewDepartment)
      .map(id => WORKSPACE_ITEMS.find(item => item.id === id))
      .filter((item): item is WorkspaceItem => Boolean(item))
      .filter(item => (!item.preview || import.meta.env.DEV && allowed.includes('credit')) && (!item.adminOnly || isMasterAdmin) && canOpenPath(allowed, item.path, disabled))
      .map(item => canViewDepartment && item.id === 'dashboard'
        ? { ...item, labelKey: undefined, label: 'Tổng quan phòng' }
        : item),
  })).filter(section => section.items.length > 0);
}

const portalSections = WORKSPACE_SECTIONS.filter(section =>
  section.id === 'dispatch' || section.id === 'storage' || section.id === 'reference',
);

export function canOpenWorkspace(allowed: readonly ModuleId[], disabled: readonly string[] = []): boolean {
  return portalSections.some(section => section.items.some(id => id !== 'blog' && canOpenScreen(allowed, id, disabled)));
}

export function crmNavigationSections(...args: Parameters<typeof visibleWorkspaceSections>): WorkspaceSection[] {
  return visibleWorkspaceSections(...args).filter(section => section.id !== 'documents' && !portalSections.some(portal => portal.id === section.id));
}

export function sidebarWorkspaceSections(
  allowed: readonly ModuleId[], isMasterAdmin: boolean, canViewDepartment = isMasterAdmin, disabled: readonly string[] = [],
): WorkspaceSection[] {
  return crmNavigationSections(allowed, isMasterAdmin, canViewDepartment, disabled).filter(
    section => section.id !== 'admin' && section.id !== 'system',
  ).map(section => {
    if (section.id !== 'credit') return section;
    const loans = WORKSPACE_ITEMS.find(item => item.id === 'loans')!;
    const contracts = section.items.find(item => item.id === 'credit-contracts');
    return { ...section, items: section.items.flatMap(item => {
      if (item.id === 'loans' && contracts) return [];
      if (item.id === 'credit-contracts') return [{ ...loans, screenId: item.screenId, path: item.path }];
      return [item];
    }) };
  });
}

export function withWorkspaceSection(sections: WorkspaceSection[], section: WorkspaceSection): WorkspaceSection[] {
  const order: readonly string[] = WORKSPACE_SECTIONS.map(entry => entry.id);
  return [...sections.filter(entry => entry.id !== section.id), section]
    .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}

export function workspaceItemPath(item: WorkspaceItem, customerId: number | null): string {
  return item.task || item.id === 'savings-pledge' ? item.path : screenPathFor(item.screenId, customerId);
}

export function legacyHubDestination(allowed: readonly ModuleId[], disabled: readonly string[] = []): string {
  const sections = visibleWorkspaceSections(allowed, false, false, disabled);
  const reference = sections.find(section=>section.id==='reference');
  const first = reference?.items[0] ?? sections[0]?.items[0];
  return first?.path ?? '/settings';
}
