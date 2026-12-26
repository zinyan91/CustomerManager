// Luật phân quyền quản lý người dùng. THUẦN (không dùng API của Deno hay trình duyệt) để hai nơi dùng chung:
// Edge Function admin-users (kiểm lại ở máy chủ, đây mới là lớp bảo vệ thật) và giao diện (chỉ để ẩn nút).

import { isValidUsername, normalizeUsername, USERNAME_ERROR } from '../_shared/username.ts';

export const ROLES = ['master_admin', 'user_admin', 'user'] as const;
export type Role = (typeof ROLES)[number];

export const MIN_PASSWORD_LENGTH = 8;

export interface DeleteBlockerSpec {
  table: string;
  column: string;
  label: string;
}

export const DELETE_BLOCKERS: readonly DeleteBlockerSpec[] = [
  { table: 'Customers', column: 'OwnerId', label: 'khách hàng phụ trách' },
  { table: 'CollateralAppraisals', column: 'PerformedBy', label: 'lần thẩm định tài sản' },
  { table: 'PostLoanControlRecords', column: 'PerformedBy', label: 'bản ghi kiểm soát sau vay' },
  { table: 'QuizQuestions', column: 'CreatedBy', label: 'câu hỏi trắc nghiệm' },
  { table: 'TeamMemberships', column: 'UserId', label: 'lịch sử thành viên team' },
  { table: 'KpiPeriods', column: 'CreatedBy', label: 'kỳ KPI đã tạo' },
  { table: 'MemberKpiTargets', column: 'UserId', label: 'chỉ tiêu KPI' },
  { table: 'KpiObservations', column: 'UserId', label: 'số liệu KPI' },
  { table: 'KpiInputBatches', column: 'PublishedBy', label: 'lần công bố KPI' },
  { table: 'KpiAuditLog', column: 'ChangedBy', label: 'nhật ký KPI' },
  { table: 'LoanProgressEntries', column: 'OwnerId', label: 'hồ sơ tiến độ đã tạo' },
  { table: 'LoanProgressEntries', column: 'AssigneeId', label: 'hồ sơ tiến độ phụ trách' },
  { table: 'LoanProgressHistory', column: 'ChangedBy', label: 'lịch sử tiến độ hồ sơ' },
  { table: 'docs_disbursements', column: 'owner_id', label: 'hồ sơ giải ngân' },
  { table: 'docs_leases', column: 'owner_id', label: 'hợp đồng thuê' },
  { table: 'docs_repairs', column: 'owner_id', label: 'hồ sơ sửa chữa nhà' },
  { table: 'docs_card_dossiers', column: 'owner_id', label: 'hồ sơ thẻ tín dụng' },
];

const MISSING_TABLE_CODES = new Set(['42P01', 'PGRST205']);

export const isMissingTableError = (error: { code?: string | null } | null | undefined): boolean =>
  typeof error?.code === 'string' && MISSING_TABLE_CODES.has(error.code);

export const isRole = (value: unknown): value is Role => typeof value === 'string' && (ROLES as readonly string[]).includes(value);
export const isAdminRole = (role: unknown): role is 'master_admin' => role === 'master_admin';

export function isUserBanned(bannedUntil: string | null | undefined, nowMs = Date.now()): boolean {
  if (typeof bannedUntil !== 'string' || !bannedUntil.trim()) return false;
  const until = Date.parse(bannedUntil);
  return Number.isFinite(until) && until > nowMs;
}

export function assignableRoles(actor: Role | null): Role[] {
  return isAdminRole(actor) ? [...ROLES] : [];
}

export function canManageTarget(actor: Role | null, _targetRole: Role | null): boolean {
  return isAdminRole(actor);
}

export const isValidEmail = (email: unknown): boolean =>
  typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

export const passwordError = (password: unknown): string | null =>
  typeof password === 'string' && password.length >= MIN_PASSWORD_LENGTH
    ? null
    : `Mật khẩu tạm tối thiểu ${MIN_PASSWORD_LENGTH} ký tự.`;

export function buildInternalUserEmail(
  username: string,
  suffix = crypto.randomUUID().replace(/-/g, ''),
): string {
  const safeSuffix = suffix.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 16) || 'u';
  const prefix = normalizeUsername(username).slice(0, 44);
  return `${prefix}.${safeSuffix}@app.local`;
}

export function hasOtherActiveMasterAdmin(
  users: ReadonlyArray<{ id: string; role: Role | null; bannedUntil?: string | null }>,
  targetUserId: string,
  nowMs = Date.now(),
): boolean {
  return users.some(
    (u) => u.id !== targetUserId && u.role === 'master_admin' && !isUserBanned(u.bannedUntil, nowMs),
  );
}

export interface Actor {
  id: string;
  role: Role | null;
  banned?: boolean;
}

interface StaffFields {
  employeeCode?: string | null;
  rboLevel?: number | null;
}

export type AdminAction =
  | ({ action: 'create'; username?: string; email?: string; fullName: string; role: Role; password: string } & StaffFields)
  | ({ action: 'update'; userId: string; username?: string; fullName?: string; role?: Role; disabled?: boolean; newPassword?: string } & StaffFields)
  | { action: 'delete'; userId: string };

const MSG_NOT_ADMIN = 'Chỉ Admin được quản lý người dùng.';
const MSG_NO_TARGET = 'Không tìm thấy tài khoản.';
function staffFieldError(fields: StaffFields, role: Role | null): string | null {
  const { employeeCode, rboLevel } = fields;
  if (employeeCode != null && (typeof employeeCode !== 'string' || !/^[A-Za-z0-9_-]{1,32}$/.test(employeeCode.trim()))) {
    return 'Mã nhân sự gồm tối đa 32 ký tự chữ, số, gạch nối hoặc gạch dưới.';
  }
  if (rboLevel != null && (role !== 'user' || !Number.isInteger(rboLevel) || rboLevel < 1 || rboLevel > 6)) {
    return 'Bậc RBO phải là số nguyên từ 1 đến 6 và chỉ áp dụng cho RBO.';
  }
  return null;
}

export function checkAdminAction(actor: Actor, req: AdminAction, target: { role: Role | null } | null): string | null {
  if (actor.banned) return 'Tài khoản đã bị khóa.';
  if (!isAdminRole(actor.role)) return MSG_NOT_ADMIN;

  if (req.action === 'create') {
    if (req.username !== undefined) {
      if (typeof req.username !== 'string' || !isValidUsername(req.username)) return USERNAME_ERROR;
      if (req.email !== undefined && !isValidEmail(req.email)) return 'Email không hợp lệ.';
    } else if (typeof req.email !== 'string' || !isValidEmail(req.email)) {
      return 'Email không hợp lệ.';
    }
    if (typeof req.fullName !== 'string' || !req.fullName.trim()) return 'Nhập họ tên.';
    const pw = passwordError(req.password);
    if (pw) return pw;
    if (!isRole(req.role) || !assignableRoles(actor.role).includes(req.role)) return 'Bạn không được tạo tài khoản với vai trò này.';
    return staffFieldError(req, req.role);
  }

  if (typeof req.userId !== 'string' || !req.userId.trim()) return MSG_NO_TARGET;
  if (!target) return MSG_NO_TARGET;
  const isSelf = req.userId === actor.id;

  if (req.action === 'delete') return isSelf ? 'Không thể tự xóa tài khoản của mình.' : null;

  if (req.username !== undefined && (typeof req.username !== 'string' || !isValidUsername(req.username))) return USERNAME_ERROR;
  if (req.fullName !== undefined && (typeof req.fullName !== 'string' || !req.fullName.trim())) return 'Nhập họ tên.';
  if (req.newPassword !== undefined) {
    const pw = passwordError(req.newPassword);
    if (pw) return pw;
  }
  if (req.disabled !== undefined && typeof req.disabled !== 'boolean') return 'Trạng thái khóa tài khoản không hợp lệ.';
  if (req.role !== undefined) {
    if (!isRole(req.role) || !assignableRoles(actor.role).includes(req.role)) return 'Bạn không được gán vai trò này.';
    if (isSelf && req.role !== actor.role) return 'Không thể tự đổi vai trò của chính mình.';
  }
  if (req.disabled === true && isSelf) return 'Không thể tự khóa tài khoản của mình.';
  if (target.role === null && req.role === undefined) return 'Chọn vai trò cho tài khoản này.';
  return staffFieldError(req, req.role ?? target.role);
}
