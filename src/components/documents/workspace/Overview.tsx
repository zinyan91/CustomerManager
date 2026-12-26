import './docsList.css';
import { useOverview } from '../../../hooks/useOverview';
import { FilePenLine, Plus, Eye, Pencil, Trash2 } from 'lucide-react';
import type { DocsState } from '../../../hooks/useDocsWorkspace';
import { Button } from '../../ui/Button';

export function Overview({ c }: { c: DocsState }) {
  const {gn,groups,rows,loading}=useOverview(c);
  return (
    <div className="p-4 sm:p-7">
      <header className="flex items-center justify-between gap-3 mb-6">
        <h1 className="text-xl font-bold">Tổng quan</h1>
        <Button
          className="h-10 shrink-0 whitespace-nowrap rounded-lg! px-4! text-sm! flex-row! flex-nowrap!"
          leftIcon={<Plus size={17} />}
          disabled={!!c.completed.busy}
          onClick={() => c.setGroup('')}
        >
          Tạo mới
        </Button>
      </header>
      <section className="rounded-xl border border-line bg-panel">
        {groups.map(group => group.error && (
          <div key={group.kind} role="alert" className="text-neg p-4">
            {group.error} <Button onClick={group.retry}>Thử lại</Button>
          </div>
        ))}
        {gn.error && (
          <div role="alert" className="text-neg p-4">
            {gn.error} <Button onClick={gn.retry}>Thử lại</Button>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="docs-list w-full text-left text-sm whitespace-nowrap">
            <thead className="border-y border-line bg-surface text-ink-muted text-xs">
              <tr>
                {['STT', 'CIF', 'Tên KH', 'Tên Biểu mẫu', 'Phần đang nhập', 'Lưu lần cuối', ''].map(
                  (h) => (
                    <th className="py-3 px-4" key={h}>
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {!c.completed.loading && rows.map((row, index) => (
                <tr key={row.key} className="border-b border-line last:border-0 hover:bg-surface">
                  <td className="row-number px-4 py-4 tabular-nums">{index + 1}</td>
                  <td className="customer-cif px-4 tabular-nums">{row.cif || '—'}</td>
                  <td className="customer-name px-4 font-semibold">{row.name}</td>
                  <td className="px-4">{row.label}</td>
                  <td className="px-4">{row.part}</td>
                  <td className="px-4">{new Date(row.saved).toLocaleString('vi-VN')}</td>
                  <td className="px-3">
                    <div className="flex">
                      <Button variant="ghost" disabled={!!c.completed.busy || loading} onClick={()=>c.completed.finish(row)}>
                        {c.completed.busy===row.key?'Đang lưu PDF…':'Hoàn thành'}
                      </Button>
                      <Button disabled={!!c.completed.busy} aria-label="Sửa" variant="ghost" onClick={row.edit}><Pencil size={16}/></Button>
                      <Button disabled={!!c.completed.busy} aria-label="Xem" variant="ghost" onClick={row.view}><Eye size={16}/></Button>
                      <Button aria-label="Xóa" disabled={!!c.completed.busy || gn.busy || groups.some(group => group.busy)} variant="ghost" className="text-neg!" onClick={row.remove}><Trash2 size={16}/></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {loading ? (
          <p className="p-5">Đang tải…</p>
        ) : (
          !rows.length &&
          !groups.some(group => group.error) && !gn.error &&
          !c.completed.error && !c.error &&
          !c.legacy.customerError && (
            <div className="grid justify-items-center gap-4 py-16 text-ink-muted">
              <FilePenLine size={32} />
              <p>Chưa có biểu mẫu đang soạn</p>
            </div>
          )
        )}
      </section>
    </div>
  );
}
