import { useState } from 'react';
import { AlertCircle, Loader2, Wand2, Copy, Check } from 'lucide-react';
import { assignableRoles, checkAdminAction, displayName, generateTempPassword, rboJobTitle, type Actor, type AdminUser, type Role } from '../../lib/userAdmin';
import { roleLabel } from '../../lib/permissions';
import { primaryBtn, secondaryBtn } from '../admin/tableStyles';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/Dialog';

export interface UserFormValues {
  username: string;
  fullName: string;
  role: Role | '';
  password: string;
  employeeCode: string;
  rboLevel: number | null;
}

interface UserFormModalProps {
  /** Tài khoản đang sửa; null khi thêm mới. */
  user: AdminUser | null;
  actor: Actor;
  /** Ném lỗi để form hiển thị; trả về bình thường thì form đóng. */
  onSubmit: (values: UserFormValues) => Promise<void>;
  onClose: () => void;
}

const control =
  'w-full px-3 py-2 rounded-lg border border-line bg-panel text-ink text-sm disabled:opacity-60';
const label = 'block text-xs font-semibold text-ink-muted mb-1';
const rboGroups = [[1, 2, 3], [4, 5, 6]] as const;

/** Form thêm hoặc sửa người dùng. Kiểm bằng đúng luật của máy chủ trước khi gửi. */
export function UserFormModal({ user, actor, onSubmit, onClose }: UserFormModalProps) {
  const editing = user !== null;
  const roles = assignableRoles(actor.role);
  const isSelf = user?.id === actor.id;

  const [values, setValues] = useState<UserFormValues>({
    username: user?.username ?? user?.email?.split('@')[0] ?? '',
    fullName: user?.fullName ?? '',
    role: user?.role ?? (roles.includes('user') ? 'user' : ''),
    password: '',
    employeeCode: user?.employeeCode ?? '',
    rboLevel: user?.rboLevel ?? null,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const rboTitle = rboJobTitle(values.rboLevel);
  const rboGroup = rboGroups.find(([first]) => rboJobTitle(first) === rboTitle);

  const patch = (p: Partial<UserFormValues>) => setValues((v) => ({ ...v, ...p }));

  const validate = (): string | null => {
    const staff = { employeeCode: values.employeeCode.trim() || null, rboLevel: values.role === 'user' ? values.rboLevel : null };
    if (!editing) {
      return checkAdminAction(actor, { action: 'create', username: values.username, fullName: values.fullName, role: values.role as Role, password: values.password, ...staff }, null);
    }
    return checkAdminAction(
      actor,
      {
        action: 'update',
        ...staff,
        userId: user.id,
        username: values.username,
        fullName: values.fullName,
        ...(values.role ? { role: values.role } : {}),
        ...(values.password ? { newPassword: values.password } : {}),
      },
      { role: user.role }
    );
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const invalid = validate();
    if (invalid) {
      setError(invalid);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(values);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được người dùng.');
      setSubmitting(false);
    }
  };

  const copyPassword = async () => {
    try {
      await navigator.clipboard.writeText(values.password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Trình duyệt không cho sao chép tự động. Hãy bôi đen mật khẩu rồi sao chép thủ công.');
    }
  };

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent
        aria-describedby={undefined}
        className="max-w-[calc(100%-2rem)] overflow-hidden"
      >
        <DialogHeader className="pr-12">
          <DialogTitle>{editing ? `Sửa ${displayName(user)}` : 'Thêm người dùng'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="flex min-h-0 flex-col">

          <div className="min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4">
            <div>
              <label htmlFor="uf-username" className={label}>Tên đăng nhập</label>
              <input id="uf-username" type="text" value={values.username} onChange={(e) => patch({ username: e.target.value })} className={control} autoComplete="off" autoCapitalize="none" spellCheck={false} />
            </div>
            <div>
              <label htmlFor="uf-name" className={label}>Họ tên</label>
              <input id="uf-name" value={values.fullName} onChange={(e) => patch({ fullName: e.target.value })} className={control} />
            </div>
            <div>
              <label htmlFor="uf-employee-code" className={label}>Mã nhân sự</label>
              <input id="uf-employee-code" value={values.employeeCode} maxLength={32}
                onChange={event => patch({ employeeCode: event.target.value })} className={control} />
            </div>
            <div>
              <label htmlFor="uf-role" className={label}>Vai trò</label>
              <select id="uf-role" value={values.role} disabled={isSelf} onChange={(e) => patch({ role: e.target.value as Role })} className={control}>
                {values.role === '' && <option value="">Chọn vai trò</option>}
                {user?.role && !roles.includes(user.role) && <option value={user.role}>{roleLabel(user.role)}</option>}
                {roles.map((r) => (
                  <option key={r} value={r}>{roleLabel(r)}</option>
                ))}
              </select>
            </div>
            {values.role === 'user' && (
              <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
                <div>
                  <label htmlFor="uf-rbo-title" className={label}>Chức danh</label>
                  <select id="uf-rbo-title" value={rboGroup?.[0] ?? ''} className={control}
                    onChange={event => patch({ rboLevel: event.target.value ? Number(event.target.value) : null })}>
                    <option value="">Chưa cập nhật</option>
                    {rboGroups.map(([first]) => <option key={first} value={first}>{rboJobTitle(first)}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="uf-rbo-level" className={label}>Bậc RBO</label>
                  <select id="uf-rbo-level" value={values.rboLevel ?? ''} className={control}
                    onChange={event => patch({ rboLevel: event.target.value ? Number(event.target.value) : null })}>
                    <option value="">Chưa xếp bậc</option>
                    {(rboGroup ?? rboGroups.flat()).map(level => <option key={level} value={level}>{level}</option>)}
                  </select>
                </div>
              </div>
            )}
            <div>
              <label htmlFor="uf-password" className={label}>{editing ? 'Đặt lại mật khẩu (bỏ trống nếu không đổi)' : 'Mật khẩu tạm'}</label>
              <div className="flex flex-wrap gap-2">
                <input
                  id="uf-password"
                  value={values.password}
                  onChange={(e) => patch({ password: e.target.value })}
                  className={`${control} min-w-0 flex-1 basis-full sm:basis-0`}
                  autoComplete="new-password"
                />
                <button type="button" onClick={() => patch({ password: generateTempPassword() })} className="px-3 py-2 rounded-lg border border-line text-sm font-medium text-ink hover:bg-surface inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
                  <Wand2 className="w-4 h-4" />
                  Tạo mật khẩu
                </button>
                <button type="button" onClick={copyPassword} disabled={!values.password} aria-label="Sao chép mật khẩu" className="p-2 rounded-lg border border-line text-ink-muted hover:bg-surface disabled:opacity-40 cursor-pointer">
                  {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>
            {error && (
              <div role="alert" className="flex items-start gap-2 text-sm text-neg">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="flex shrink-0 justify-end gap-2.5 border-t border-line px-4 py-4 sm:px-6">
            <button type="button" onClick={onClose} className={`${secondaryBtn} shrink-0 whitespace-nowrap`}>
              Hủy
            </button>
            <button type="submit" disabled={submitting} className={`${primaryBtn} inline-flex shrink-0 items-center gap-2 whitespace-nowrap`}>
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {editing ? 'Lưu thay đổi' : 'Tạo tài khoản'}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
