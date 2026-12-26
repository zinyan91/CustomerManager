import { HUB_TASKS, type HubTaskItem } from './hubTasks';
import { depositCustomersPath, isPledgePath } from './depositRoutes';
import { customerScreenOfPath } from './customerRoutes';
import type { TranslationKey } from './i18n';
import { NAV_ITEMS, type NavGroup, type NavItem, type ScreenId } from './navigation';
import { ROUTE_OF, screenIdOfPath } from './routes';

export const MODULE_IDS = ['credit', 'deposit', 'rates', 'dispatch', 'storage', 'inventory', 'quiz', 'tools'] as const;
export type ModuleId = (typeof MODULE_IDS)[number];

export const MODULE_LABELS: Record<ModuleId, string> = {
  credit: 'Hồ sơ tín dụng',
  deposit: 'Quản lý tiền gửi',
  rates: 'Lãi suất và vốn',
  dispatch: 'Văn thư',
  storage: 'Kho lưu trữ',
  inventory: 'Dự toán, kho hàng, bán lẻ',
  quiz: 'Ôn tập nghiệp vụ',
  tools: 'Công cụ tính',
};

/** Module chặn được ở CSDL. Công cụ tính chạy hoàn toàn trên trình duyệt nên chỉ ẩn được ở giao diện. */
export const MODULE_DB_ENFORCED: Record<ModuleId, boolean> = {
  credit: true, deposit: true, rates: true, dispatch: true, storage: true, inventory: true, quiz: true, tools: false,
};

export interface ModulePreset {
  id: string;
  label: string;
  modules: readonly ModuleId[];
}

export const MODULE_PRESETS: readonly ModulePreset[] = [
  { id: 'full', label: 'Đầy đủ', modules: MODULE_IDS },
  { id: 'dispatch-only', label: 'Chỉ Văn thư', modules: ['dispatch'] },
  { id: 'deposit-only', label: 'Chỉ Tiền gửi', modules: ['deposit'] },
];

/** null = màn luôn mở, không thuộc module nào. */
export const SCREEN_MODULE: Record<ScreenId, ModuleId | null> = {
  dashboard: 'credit',
  hub: null,
  customers: 'credit',
  disbursement: 'credit',
  'credit-contracts': 'credit',
  loans: 'credit',
  collaterals: 'credit',
  'mortgage-contracts': 'credit',
  'savings-pledge': 'deposit',
  'credit-cards': 'credit',
  templates: 'credit',
  'post-loan': 'credit',
  'rate-quote': 'rates',
  cof: 'rates',
  dispatches: 'dispatch',
  storage: 'storage',
  inventory: 'inventory',
  'shopping-checklist': 'inventory',
  'purchase-statement': 'inventory',
  'retail-invoice': 'inventory',
  'quiz-bank': 'quiz',
  calculators: 'tools',
  'business-plan': 'tools',
  'corporate-financial': 'tools',
  'xml-viewer': 'tools',
  reports: 'tools',
  mdsdv: 'tools',
  'card-policies': 'tools',
  'service-fees': 'tools',
  blog: 'tools',
  admin: null,
  settings: null,
};

/** Tác vụ Hub có thể trỏ sang màn khác module (ví dụ /hub/toi), nên có bảng riêng. */
export const HUB_TASK_MODULE: Record<string, ModuleId> = {
  templates: 'credit',
  disbursement: 'credit',
  'corporate-financial': 'tools',
  'xml-viewer': 'tools',
  cof: 'rates',
  toi: 'rates',
  reports: 'tools',
  estimate: 'inventory',
  'shopping-checklist': 'inventory',
  'retail-invoice': 'inventory',
  'purchase-statement': 'inventory',
  mdsdv: 'tools',
  'card-policies': 'tools',
  'quiz-bank': 'quiz',
};

export interface ModuleFeature {
  id: string;
  path: string;
  label: string;
}

const CREDIT_WORKSPACES = [
  { id: 'team-kpi', path: '/team-kpi', label: 'Team & KPI' },
  { id: 'kpi-forecast', path: '/kpi-forecast', label: 'Dự báo KPI' },
  { id: 'loan-progress', path: '/loan-progress', label: 'Báo cáo tiến độ' },
];

export function moduleFeatures(label: (key: TranslationKey) => string): Record<ModuleId, ModuleFeature[]> {
  const out = Object.fromEntries(MODULE_IDS.map((id) => [id, [] as ModuleFeature[]])) as Record<ModuleId, ModuleFeature[]>;
  const seen = new Set<string>();
  for (const item of NAV_ITEMS) {
    const module = SCREEN_MODULE[item.id];
    if (!module) continue;
    out[module].push({ id: item.id, path: item.path, label: label(item.labelKey) });
    seen.add(item.id);
  }
  out.credit.push(...CREDIT_WORKSPACES.filter(feature => feature.id === 'kpi-forecast'));
  out.tools.push(
    { id: 'service-fees', path: ROUTE_OF['service-fees'], label: 'Biểu phí dịch vụ' },
    { id: 'blog', path: ROUTE_OF.blog, label: 'Blog nghiệp vụ' },
  );
  for (const task of HUB_TASKS) {
    const module = HUB_TASK_MODULE[task.id];
    const id = featureIdOfPath(task.path);
    if (!module || !id || id === 'reports' || seen.has(id)) continue;
    out[module].push({ id, path: task.path, label: task.shortName });
    seen.add(id);
  }
  return out;
}

export function normalizeDisabledFeatures(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((id): id is string => typeof id === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(id)))].sort();
}

export function sameDisabledFeatures(a: readonly string[], b: readonly string[]) {
  const left = normalizeDisabledFeatures(a);
  const right = normalizeDisabledFeatures(b);
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

function normalizedPath(pathname: string) {
  const path = pathname.split(/[?#]/)[0].replace(/\/{2,}/g, '/').replace(/\/+$/, '').toLowerCase() || '/';
  try { return decodeURI(path).toLowerCase(); } catch { return path; }
}

export function featureIdOfPath(pathname: string): string | null {
  const clean = normalizedPath(pathname);
  if (clean === depositCustomersPath || isPledgePath(clean)) return 'savings-pledge';
  if (clean === '/kpi-dot') return 'kpi-forecast';
  if (clean === '/hub/dispatches') return 'dispatches';
  if (clean === '/hub/storage') return 'storage';
  if (clean === '/hub/estimate') return 'estimate';
  if (clean === '/hub/toi') return 'toi';
  const dedicated = CREDIT_WORKSPACES.find(feature => feature.path === clean);
  if (dedicated) return dedicated.id;
  const customerScreen = customerScreenOfPath(clean);
  if (customerScreen) return customerScreen;
  return screenIdOfPath(clean);
}

export function normalizeModules(value: unknown): ModuleId[] {
  if (!Array.isArray(value)) return [];
  const present = new Set<unknown>(value);
  return MODULE_IDS.filter((id) => present.has(id));
}

/** Module thực dùng được. Hai vai trò quản trị và tài khoản chưa có dòng cờ (stored = null) có đủ module, giống has_module ở CSDL. */
export function resolveModules(stored: unknown, unrestricted: boolean): ModuleId[] {
  if (unrestricted || stored === null || stored === undefined) return [...MODULE_IDS];
  return normalizeModules(stored);
}

export function toggleModule(current: readonly ModuleId[], id: ModuleId): ModuleId[] {
  const next = current.includes(id) ? current.filter((m) => m !== id) : [...current, id];
  return normalizeModules(next);
}

export function sameModules(a: readonly ModuleId[], b: readonly ModuleId[]): boolean {
  const x = normalizeModules(a);
  const y = normalizeModules(b);
  return x.length === y.length && x.every((id, i) => id === y[i]);
}

export function canOpenScreen(allowed: readonly ModuleId[], id: ScreenId, disabled: readonly string[] = []): boolean {
  if (disabled.includes(id) && id !== 'settings' && id !== 'hub' && id !== 'admin') return false;
  if (id === 'reports') return allowed.includes('credit') || allowed.includes('tools');
  if (id === 'savings-pledge') return allowed.includes('credit') || allowed.includes('deposit');
  const module = SCREEN_MODULE[id];
  return module === null || allowed.includes(module);
}

/** Tác vụ chưa khai báo module bị chặn (đóng khi thiếu), test buộc mọi tác vụ đều được khai báo. */
export function canUseHubTask(allowed: readonly ModuleId[], task: Pick<HubTaskItem, 'id'>): boolean {
  if (task.id === 'reports') return allowed.includes('credit') || allowed.includes('tools');
  const module = HUB_TASK_MODULE[task.id];
  return module !== undefined && allowed.includes(module);
}

/** Đường dẫn không thuộc màn hay tác vụ nào do bộ định tuyến xử lý (trang không tồn tại). */
export function canOpenPath(allowed: readonly ModuleId[], pathname: string, disabled: readonly string[] = []): boolean {
  const clean = normalizedPath(pathname);
  if (isPledgePath(clean)) return allowed.includes('credit') && canOpenScreen(allowed, 'savings-pledge', disabled);
  if (clean.startsWith('/pledges/')) return false;
  if (clean === depositCustomersPath) return canOpenScreen(allowed, 'savings-pledge', disabled);
  const id = featureIdOfPath(clean);
  if (id && disabled.includes(id) && id !== 'settings' && id !== 'hub' && id !== 'admin') return false;
  if (clean === '/team-kpi' || clean === '/kpi-forecast' || clean === '/kpi-dot' || clean === '/loan-progress') return allowed.includes('credit');
  if (clean === '/hub/dispatches') return canOpenScreen(allowed, 'dispatches', disabled);
  if (clean === '/hub/storage') return canOpenScreen(allowed, 'storage', disabled);
  const task = HUB_TASKS.find((t) => t.path === clean);
  if (task) return canUseHubTask(allowed, task);
  const customerScreen = customerScreenOfPath(clean);
  if (customerScreen) return canOpenScreen(allowed, customerScreen, disabled);
  if (clean.startsWith('/customers/') || clean.startsWith('/loans/')) return false;
  const screen = screenIdOfPath(clean);
  return screen ? canOpenScreen(allowed, screen, disabled) : true;
}

export function visibleHubTasks(allowed: readonly ModuleId[], disabled: readonly string[] = []): HubTaskItem[] {
  return HUB_TASKS.filter(task => canOpenPath(allowed, task.path, disabled));
}

export function filterNavItems(items: readonly NavItem[], allowed: readonly ModuleId[]): NavItem[] {
  return items.filter((i) => canOpenScreen(allowed, i.id));
}

export function filterNavGroups(groups: readonly NavGroup[], allowed: readonly ModuleId[]): NavGroup[] {
  return groups
    .map((g) => ({ ...g, items: filterNavItems(g.items, allowed) }))
    .filter((g) => g.items.length > 0);
}

/** Giữ đích dự phòng theo quyền để không quay lại danh mục cũ. */
export function landingPath(allowed: readonly ModuleId[], disabled: readonly string[] = []): string {
  if (canOpenScreen(allowed, 'dashboard', disabled)) return ROUTE_OF.dashboard;
  const first = NAV_ITEMS.find((i) => SCREEN_MODULE[i.id] !== null && canOpenScreen(allowed, i.id, disabled));
  if (first) return first.path;
  return visibleHubTasks(allowed, disabled)[0]?.path ?? ROUTE_OF.settings;
}
