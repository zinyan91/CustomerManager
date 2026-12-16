import { useState, type FormEvent } from 'react';
import { useStaffAccounts } from '../../hooks/useStaffAccounts';
import { useAdminUsers } from '../../hooks/useAdminUsers';
import { Pencil, Trash2 } from 'lucide-react';
import { useLoanOfficerAdmin } from '../../hooks/useLoanOfficerAdmin';
import { AdminPageHeader } from '../admin/AdminPageHeader';
import { headRow, panel, primaryBtn, secondaryBtn, td, th } from '../admin/tableStyles';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/Dialog';
import { Input, Select } from '../ui/Field';
import { STAFF_POSITIONS, staffGroup, type StaffGroup, type StaffPosition } from '../../lib/disbursementReport/officers';
import { accountJobTitle, displayName } from '../../lib/userAdmin';

const POSITIONS = Object.entries(STAFF_POSITIONS) as [StaffPosition, string][];
const STAFF_GROUP_LABEL: Record<StaffGroup, string> = {
  business: 'Nhân viên kinh doanh',
  transactions: 'Bộ phận giao dịch',
};

export function AdminLoanOfficersView({ group = 'business', reports = false }: { group?: StaffGroup; reports?: boolean }) {
  const crm = useAdminUsers(!reports);
  const directory = useStaffAccounts(reports);
  const accounts = reports ? directory : crm;
  const admin = useLoanOfficerAdmin();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [position, setPosition] = useState<StaffPosition | ''>('');
  const [editing, setEditing] = useState<{ code: string; name: string; employeeCode: string; position: StaffPosition | ''; userId: string } | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const accountsById = new Map(accounts.users.map(account => [account.id, account]));
  const officers = admin.officers.filter(officer => {
    const account = officer.userId ? accountsById.get(officer.userId) : undefined;
    return (account && accountJobTitle(account) ? 'business' : staffGroup(officer.position)) === group;
  });
  const linkedIds = new Set(admin.officers.flatMap(officer => officer.userId ? [officer.userId] : []));
  const editingOfficer = admin.officers.find(officer => officer.code === editing?.code);

  const submitAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (await admin.add(code, name, { employeeCode: employeeCode.trim() || null, position: position || null })) {
      setCode('');
      setName('');
      setEmployeeCode('');
      setPosition('');
    }
  };

  const submitRename = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const userId = editing.userId || null;
    const linkFields = (editingOfficer?.userId ?? null) !== userId ? { userId } : {};
    if (await admin.update(editing.code, editing.name, userId ? linkFields : {
      ...linkFields, employeeCode: editing.employeeCode.trim() || null, position: editing.position || null,
    })) setEditing(null);
  };

  return <div className="space-y-5 text-ink">
    <AdminPageHeader title={STAFF_GROUP_LABEL[group]}>
      <button className={secondaryBtn} onClick={() => void Promise.all([admin.reload(), accounts.reload()])}
        disabled={admin.loading || accounts.loading}>Làm mới</button>
    </AdminPageHeader>

    <form onSubmit={submitAdd} aria-label="Thêm cán bộ" className="flex flex-wrap items-end gap-2">
      <label className="space-y-1 w-40">
        <span className="block text-xs text-ink-muted">Mã cán bộ</span>
        <Input value={code} onChange={e => setCode(e.target.value)} autoComplete="off" />
      </label>
      <label className="space-y-1 w-72">
        <span className="block text-xs text-ink-muted">Họ tên</span>
        <Input value={name} onChange={e => setName(e.target.value)} autoComplete="off" />
      </label>
      <label className="space-y-1 w-40">
        <span className="block text-xs text-ink-muted">Mã nhân sự</span>
        <Input value={employeeCode} onChange={e => setEmployeeCode(e.target.value)} autoComplete="off" />
      </label>
      <label className="space-y-1 w-72">
        <span className="block text-xs text-ink-muted">Chức danh</span>
        <Select value={position} onChange={e => setPosition(e.target.value as StaffPosition | '')}
          required={group === 'transactions'}>
          <option value="">{group === 'transactions' ? 'Chọn chức danh' : 'Chưa cập nhật'}</option>
          {POSITIONS.filter(([id]) => staffGroup(id) === group).map(([id, label]) =>
            <option key={id} value={id}>{label}</option>)}
        </Select>
      </label>
      <button type="submit" className={primaryBtn} disabled={admin.busy === 'add' || !!accounts.error}>Thêm</button>
    </form>

    {admin.error && !editing && <p role="alert" className="text-sm text-neg">{admin.error}</p>}
    {accounts.error && <p role="alert" className="text-sm text-neg">{accounts.error}</p>}

    {accounts.error ? null : admin.loading || accounts.loading ? <p role="status" className="py-12 text-center text-sm text-ink-muted">Đang tải danh mục cán bộ…</p>
      : officers.length === 0 ? <p className="border border-line bg-panel p-10 text-center text-sm text-ink-muted">Chưa có cán bộ nào.</p>
        : <div className={panel}>
          <table aria-label="Danh mục cán bộ quản lý" className="w-full text-sm">
            <thead>
              <tr className={headRow}>
                <th className={`${th} w-14 text-right`}>STT</th>
                <th className={`${th} w-40`}>Mã cán bộ</th>
                <th className={th}>Họ tên</th>
                <th className={th}>Mã nhân sự</th>
                <th className={th}>Chức danh</th>
                <th className={`${th} w-28 border-r-0`}><span className="sr-only">Thao tác</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {officers.map((o, i) => {
                const account = o.userId ? accountsById.get(o.userId) : undefined;
                const positionLabel = (account && accountJobTitle(account)) || (o.position && STAFF_POSITIONS[o.position]) || '—';
                return <tr key={o.code}>
                  <td className={`${td} text-right tabular-nums text-ink-muted`}>{i + 1}</td>
                  <td className={`${td} tabular-nums`}>{o.code}</td>
                  <td className={td}>{o.name}</td>
                  <td className={td}>{(o.userId ? account?.employeeCode : o.employeeCode) ?? '—'}</td>
                  <td className={td}>{positionLabel}</td>
                  <td className={`${td} border-r-0`}>
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" aria-label={`Sửa cán bộ ${o.code}`} title="Sửa cán bộ"
                        onClick={() => setEditing({ code: o.code, name: o.name, employeeCode: o.employeeCode ?? '', position: o.position ?? '', userId: o.userId ?? '' })}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button size="sm" variant="ghost" aria-label={`Xóa cán bộ ${o.code}`} title="Xóa"
                        disabled={admin.busy === o.code} onClick={() => setConfirmRemove(o.code)} className="text-ink-muted hover:text-neg">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </td>
                </tr>;
              })}
            </tbody>
          </table>
        </div>}

    {editing && <Dialog open onOpenChange={open => { if (!open) setEditing(null); }}>
      <DialogContent aria-describedby={undefined} className="max-w-[calc(100%-2rem)] overflow-hidden">
        <DialogHeader className="pr-12">
          <DialogTitle>Sửa cán bộ {editing.code}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submitRename} className="flex min-h-0 flex-col">
          <div className="min-h-0 space-y-4 overflow-y-auto p-4 sm:p-5">
            <label className="block space-y-1">
              <span className="block text-xs text-ink-muted">Họ tên</span>
              <Input aria-label={`Họ tên cán bộ ${editing.code}`} value={editing.name}
                onChange={e => setEditing({ ...editing, name: e.target.value })} />
            </label>
            {accounts.users.length > 0 && <label className="block space-y-1">
              <span className="block text-xs text-ink-muted">Tài khoản người dùng</span>
              <Select value={editing.userId} onChange={e => setEditing({ ...editing, userId: e.target.value })}>
                <option value="">Chưa liên kết tài khoản</option>
                {accounts.users.filter(u => u.role && (!linkedIds.has(u.id) || editingOfficer?.userId === u.id))
                  .map(u => <option key={u.id} value={u.id}>{displayName(u)}{u.employeeCode ? ` · ${u.employeeCode}` : ''}</option>)}
              </Select>
            </label>}
            {!editing.userId && <>
              <label className="block space-y-1">
                <span className="block text-xs text-ink-muted">Mã nhân sự</span>
                <Input aria-label="Sửa mã nhân sự" value={editing.employeeCode}
                  onChange={e => setEditing({ ...editing, employeeCode: e.target.value })} />
              </label>
              <label className="block space-y-1">
                <span className="block text-xs text-ink-muted">Chức danh</span>
                <Select aria-label="Sửa chức danh" value={editing.position}
                  onChange={e => setEditing({ ...editing, position: e.target.value as StaffPosition | '' })}>
                  <option value="">Chưa cập nhật</option>
                  {POSITIONS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </Select>
              </label>
            </>}
            {admin.error && <p role="alert" className="text-sm text-neg">{admin.error}</p>}
          </div>
          <div className="flex shrink-0 justify-end gap-2.5 border-t border-line p-4 sm:p-5">
            <button type="button" className={`${secondaryBtn} shrink-0 whitespace-nowrap`} onClick={() => setEditing(null)}>Hủy</button>
            <button type="submit" className={`${primaryBtn} shrink-0 whitespace-nowrap`} disabled={admin.busy === editing.code}>Lưu</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>}

    <ConfirmDialog
      open={confirmRemove !== null}
      tone="danger"
      title="Xóa cán bộ"
      message={confirmRemove ? `Xóa cán bộ ${confirmRemove} khỏi danh mục? Các báo cáo sẽ hiện mã thay cho tên.` : ''}
      confirmText="Xóa"
      onCancel={() => setConfirmRemove(null)}
      onConfirm={() => {
        const target = confirmRemove;
        setConfirmRemove(null);
        if (target) void admin.remove(target);
      }}
    />
  </div>;
}
