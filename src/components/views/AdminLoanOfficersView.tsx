import { useState, type FormEvent } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { useLoanOfficerAdmin } from '../../hooks/useLoanOfficerAdmin';
import { AdminPageHeader } from '../admin/AdminPageHeader';
import { headRow, panel, primaryBtn, secondaryBtn, td, th } from '../admin/tableStyles';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Input } from '../ui/Field';

/** Danh mục cán bộ quản lý (mã nhân viên → họ tên) mà các báo cáo dùng để hiện tên thay mã. */
export function AdminLoanOfficersView() {
  const admin = useLoanOfficerAdmin();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<{ code: string; name: string } | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);

  const submitAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (await admin.add(code, name)) {
      setCode('');
      setName('');
    }
  };

  const submitRename = async (e: FormEvent) => {
    e.preventDefault();
    if (editing && await admin.rename(editing.code, editing.name)) setEditing(null);
  };

  return <div className="space-y-5 text-ink">
    <AdminPageHeader title="Cán bộ quản lý">
      <button className={secondaryBtn} onClick={() => void admin.reload()} disabled={admin.loading}>Làm mới</button>
    </AdminPageHeader>

    <form onSubmit={submitAdd} aria-label="Thêm cán bộ" className="flex flex-wrap items-end gap-2">
      <label className="space-y-1 w-40">
        <span className="block text-xs text-ink-muted">Mã cán bộ</span>
        <Input value={code} onChange={e => setCode(e.target.value)} inputMode="numeric" autoComplete="off" />
      </label>
      <label className="space-y-1 w-72">
        <span className="block text-xs text-ink-muted">Họ tên</span>
        <Input value={name} onChange={e => setName(e.target.value)} autoComplete="off" />
      </label>
      <button type="submit" className={primaryBtn} disabled={admin.busy === 'add'}>Thêm</button>
    </form>

    {admin.error && <p role="alert" className="text-sm text-neg">{admin.error}</p>}

    {admin.loading ? <p role="status" className="py-12 text-center text-sm text-ink-muted">Đang tải danh mục cán bộ…</p>
      : admin.officers.length === 0 ? <p className="border border-line bg-panel p-10 text-center text-sm text-ink-muted">Chưa có cán bộ nào.</p>
        : <div className={panel}>
          <table aria-label="Danh mục cán bộ quản lý" className="w-full text-sm">
            <thead>
              <tr className={headRow}>
                <th className={`${th} w-14 text-right`}>STT</th>
                <th className={`${th} w-40`}>Mã cán bộ</th>
                <th className={th}>Họ tên</th>
                <th className={`${th} w-28 border-r-0`}><span className="sr-only">Thao tác</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {admin.officers.map((o, i) => {
                const isEditing = editing?.code === o.code;
                return <tr key={o.code}>
                  <td className={`${td} text-right tabular-nums text-ink-muted`}>{i + 1}</td>
                  <td className={`${td} tabular-nums`}>{o.code}</td>
                  <td className={td}>
                    {isEditing
                      ? <form onSubmit={submitRename} className="flex items-center gap-2">
                        <Input
                          aria-label={`Họ tên cán bộ ${o.code}`}
                          value={editing.name}
                          onChange={e => setEditing({ code: o.code, name: e.target.value })}
                          autoFocus
                          className="max-w-sm"
                        />
                        <button type="submit" className={primaryBtn} disabled={admin.busy === o.code}>Lưu</button>
                        <button type="button" className={secondaryBtn} onClick={() => setEditing(null)}>Hủy</button>
                      </form>
                      : o.name}
                  </td>
                  <td className={`${td} border-r-0`}>
                    {!isEditing && <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" aria-label={`Sửa tên cán bộ ${o.code}`} title="Sửa tên"
                        onClick={() => setEditing({ code: o.code, name: o.name })}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button size="sm" variant="ghost" aria-label={`Xóa cán bộ ${o.code}`} title="Xóa"
                        disabled={admin.busy === o.code} onClick={() => setConfirmRemove(o.code)} className="text-ink-muted hover:text-neg">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>}
                  </td>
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
