import { WorkspaceExport } from '../reports/WorkspaceExport';
import { useState, type FormEvent } from 'react';
import { useStaffAccounts } from '../../hooks/useStaffAccounts';
import { Pencil, Trash2 } from 'lucide-react';
import { useLoanOfficerAdmin } from '../../hooks/useLoanOfficerAdmin';
import { AdminPageHeader } from '../admin/AdminPageHeader';
import { headRow, panel, primaryBtn, secondaryBtn, td, th } from '../admin/tableStyles';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/Dialog';
import { Input, Select } from '../ui/Field';
import type { StaffGroup, StaffPosition } from '../../lib/disbursementReport/officers';
import { accountPosition, roleForPosition, staffGrade, staffDirectory, staffLabels, staffWorkbook } from '../../lib/staffDirectory';
import { downloadBytes } from '../../lib/xlsExport';
import { MIME_XLSX } from '../../lib/xlsxWriter';
import { displayName } from '../../lib/userAdmin';

import { StaffPositionFields } from '../admin/StaffPositionFields';

export function AdminLoanOfficersView({ group = 'business' }: { group?: StaffGroup }) {
  const accounts = useStaffAccounts(true);
  const admin = useLoanOfficerAdmin();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [position, setPosition] = useState<StaffPosition | ''>('');
  const [level, setLevel] = useState<number | null>(null);
  const [editing, setEditing] = useState<{ levelEdited: boolean; level: number | null; code: string; name: string; employeeCode: string; position: StaffPosition | ''; userId: string } | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const directoryRows = staffDirectory(admin.officers, accounts.users);
  const unavailable = admin.loading || accounts.loading || !!admin.busy || !!admin.error || !!accounts.error || !directoryRows.length;
  const officers = directoryRows.filter(row => row.group === group);
  const linkedIds = new Set(admin.officers.flatMap(officer => officer.userId ? [officer.userId] : []));
  const editingOfficer = admin.officers.find(officer => officer.code === editing?.code);

  const submitAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (await admin.add(code, name, { employeeCode: employeeCode.trim() || null, position: position || null, ...(level !== null ? { level } : {}) })) {
      setCode('');
      setName('');
      setEmployeeCode('');
      setPosition('');
      setLevel(null);
    }
  };

  const submitRename = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const userId = editing.userId || null;
    const linkFields = (editingOfficer?.userId ?? null) !== userId ? { userId } : {};
    const original = directoryRows.find(row => row.officer.code === editing.code);
    const nextRole = roleForPosition(editing.position);
    const levelChanged = editing.levelEdited || (original?.role !== nextRole &&
      (editingOfficer?.level != null || (nextRole === 'RBO' && !!editingOfficer?.userId)));
    if (await admin.update(editing.code, editing.name, {
      ...linkFields, ...(levelChanged ? { level: editing.level } : {}), employeeCode: editing.employeeCode.trim() || null, position: editing.position || null,
    })) setEditing(null);
  };

  return <div className="space-y-5 text-ink">
    <AdminPageHeader title={staffLabels[group]}>
      <WorkspaceExport id="staff" source={{ build: unavailable ? undefined : () => staffWorkbook(directoryRows) }}>
      <button className={secondaryBtn} type="button" disabled={unavailable}
        onClick={() => downloadBytes(staffWorkbook(directoryRows), 'Nhan-su.xlsx', MIME_XLSX)}>Xuất Excel</button>
      </WorkspaceExport>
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
      <StaffPositionFields group={group} position={position} level={level} onLevel={setLevel}
        onChange={next => {
          if (roleForPosition(next) !== roleForPosition(position)) setLevel(null);
          setPosition(next);
        }} />
      <button type="submit" className={primaryBtn} disabled={admin.busy === 'add' || !!accounts.error}>Thêm</button>
    </form>

    {admin.error && !editing && <p role="alert" className="text-sm text-neg">{admin.error}</p>}
    {accounts.error && <p role="alert" className="text-sm text-neg">{accounts.error}</p>}

    {accounts.error || (admin.error && !directoryRows.length) ? null : admin.loading || accounts.loading ? <p role="status" className="py-12 text-center text-sm text-ink-muted">Đang tải danh mục cán bộ…</p>
      : officers.length === 0 ? <p className="border border-line bg-panel p-10 text-center text-sm text-ink-muted">Chưa có cán bộ nào.</p>
        : <div className={panel}>
          <table aria-label="Danh mục cán bộ quản lý" className="w-full text-sm">
            <thead>
              <tr className={headRow}>
                <th className={`${th} w-14 text-right`}>STT</th>
                <th className={`${th} w-40`}>Mã cán bộ</th>
                <th className={th}>Họ tên</th>
                <th className={th}>Mã nhân sự</th>
                <th className={th}>Vai trò</th>
                {group === 'business' && <th className={th}>Cấp</th>}
                <th className={th}>Chức danh</th>
                <th className={`${th} w-28 border-r-0`}><span className="sr-only">Thao tác</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {officers.map(({ officer: o, employeeCode: staffCode, position: positionLabel, positionId, role, level: staffLevel }, i) => {
                return <tr key={o.code}>
                  <td className={`${td} text-right tabular-nums text-ink-muted`}>{i + 1}</td>
                  <td className={`${td} tabular-nums`}>{o.code}</td>
                  <td className={td}>{o.name}</td>
                  <td className={td}>{staffCode ?? '—'}</td>
                  <td className={td}>{role || '—'}</td>
                  {group === 'business' && <td className={td}>{staffLevel ?? '—'}</td>}
                  <td className={td}>{positionLabel || '—'}</td>
                  <td className={`${td} border-r-0`}>
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" aria-label={`Sửa cán bộ ${o.code}`} title="Sửa cán bộ"
                        onClick={() => setEditing({ levelEdited: false, level: staffLevel, code: o.code, name: o.name, employeeCode: staffCode ?? '', position: positionId, userId: o.userId ?? '' })}>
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
              <Select value={editing.userId} onChange={e => {
                const account = accounts.users.find(user => user.id === e.target.value);
                const position = editing.position || accountPosition(account);
                const grade = staffGrade({ ...editingOfficer, position: position || null }, account);
                setEditing({ ...editing, userId: e.target.value,
                  level: editing.levelEdited ? editing.level : grade.level,
                  employeeCode: editing.employeeCode || account?.employeeCode || '',
                  position });
              }}>
                <option value="">Chưa liên kết tài khoản</option>
                {accounts.users.filter(u => u.role && (!linkedIds.has(u.id) || editingOfficer?.userId === u.id))
                  .map(u => <option key={u.id} value={u.id}>{displayName(u)}{u.employeeCode ? ` · ${u.employeeCode}` : ''}</option>)}
              </Select>
            </label>}
            <label className="block space-y-1">
              <span className="block text-xs text-ink-muted">Mã nhân sự</span>
              <Input aria-label="Sửa mã nhân sự" value={editing.employeeCode}
                required={!!accounts.users.find(user => user.id === editing.userId)?.employeeCode}
                onChange={e => setEditing({ ...editing, employeeCode: e.target.value })} />
            </label>
            <StaffPositionFields editing group={group} position={editing.position}
              level={editing.level} onLevel={level => setEditing({ ...editing, level, levelEdited: true })}
              onChange={position => setEditing({ ...editing, position,
                level: roleForPosition(position) === roleForPosition(editing.position) ? editing.level : null })} />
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
