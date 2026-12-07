import { useState, type FormEvent } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { useLoanOfficerAdmin } from '../../hooks/useLoanOfficerAdmin';
import { AdminPageHeader } from '../admin/AdminPageHeader';
import { headRow, panel, primaryBtn, secondaryBtn, td, th } from '../admin/tableStyles';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Input, Select } from '../ui/Field';
import { STAFF_POSITIONS, staffGroup, type StaffGroup, type StaffPosition } from '../../lib/disbursementReport/officers';

const POSITIONS = Object.entries(STAFF_POSITIONS) as [StaffPosition, string][];
const STAFF_GROUP_LABEL: Record<StaffGroup, string> = {
  business: 'Nhân viên kinh doanh',
  transactions: 'Bộ phận giao dịch',
};

export function AdminLoanOfficersView({ group = 'business' }: { group?: StaffGroup }) {
  const admin = useLoanOfficerAdmin();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [position, setPosition] = useState<StaffPosition | ''>('');
  const [editing, setEditing] = useState<{ code: string; name: string; employeeCode: string; position: StaffPosition | '' } | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const officers = admin.officers.filter(officer => staffGroup(officer.position) === group);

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
    if (editing && await admin.update(editing.code, editing.name, {
      employeeCode: editing.employeeCode.trim() || null, position: editing.position || null,
    })) setEditing(null);
  };

  return <div className="space-y-5 text-ink">
    <AdminPageHeader title={STAFF_GROUP_LABEL[group]}>
      <button className={secondaryBtn} onClick={() => void admin.reload()} disabled={admin.loading}>Làm mới</button>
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
      <button type="submit" className={primaryBtn} disabled={admin.busy === 'add'}>Thêm</button>
    </form>

    {admin.error && <p role="alert" className="text-sm text-neg">{admin.error}</p>}

    {admin.loading ? <p role="status" className="py-12 text-center text-sm text-ink-muted">Đang tải danh mục cán bộ…</p>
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
                const isEditing = editing?.code === o.code;
                return <tr key={o.code}>
                  <td className={`${td} text-right tabular-nums text-ink-muted`}>{i + 1}</td>
                  <td className={`${td} tabular-nums`}>{o.code}</td>
                  {isEditing ? <td className={td} colSpan={4}>
                      <form onSubmit={submitRename} className="flex flex-wrap items-center gap-2">
                        <Input
                          aria-label={`Họ tên cán bộ ${o.code}`}
                          value={editing.name}
                          onChange={e => setEditing({ ...editing, name: e.target.value })}
                          autoFocus
                          className="max-w-sm"
                        />
                        <Input aria-label="Sửa mã nhân sự" value={editing.employeeCode}
                          onChange={e => setEditing({ ...editing, employeeCode: e.target.value })}
                          className="max-w-40" />
                        <Select aria-label="Sửa chức danh" value={editing.position}
                          onChange={e => setEditing({ ...editing, position: e.target.value as StaffPosition | '' })}
                          className="max-w-72">
                          <option value="">Chưa cập nhật</option>
                          {POSITIONS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                        </Select>
                        <button type="submit" className={primaryBtn} disabled={admin.busy === o.code}>Lưu</button>
                        <button type="button" className={secondaryBtn} onClick={() => setEditing(null)}>Hủy</button>
                      </form>
                    </td> : <>
                  <td className={td}>{o.name}</td>
                  <td className={td}>{o.employeeCode ?? '—'}</td>
                  <td className={td}>{o.position ? STAFF_POSITIONS[o.position] : '—'}</td>
                  <td className={`${td} border-r-0`}>
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" aria-label={`Sửa cán bộ ${o.code}`} title="Sửa cán bộ"
                        onClick={() => setEditing({ code: o.code, name: o.name, employeeCode: o.employeeCode ?? '', position: o.position ?? '' })}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button size="sm" variant="ghost" aria-label={`Xóa cán bộ ${o.code}`} title="Xóa"
                        disabled={admin.busy === o.code} onClick={() => setConfirmRemove(o.code)} className="text-ink-muted hover:text-neg">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </td>
                  </>}
                </tr>;
              })}
            </tbody>
          </table>
        </div>}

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
