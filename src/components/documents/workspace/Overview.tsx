import { leaseParts, repairParts } from '../../../lib/dossierStore';
import { TEMPLATE_BY_ID } from '../registry/templates';
import { FilePenLine, Plus, Eye, Pencil, Trash2 } from 'lucide-react';
import type { DocsState } from '../../../hooks/useDocsWorkspace';
import { formTitle, proposalParts } from '../../../lib/appraisal/reportParts';
import { sections } from '../../../lib/disbursement/draft';
import { Button } from '../../ui/Button';

export function Overview({ c }: { c: DocsState }) {
  const { gn, lease, repair } = c;
  const rows = [
    ...c.rows.map((row) => ({
      key: row.id,
      name: row.name,
      cif: row.cif,
      label: formTitle(row.form ?? 'BM11'),
      part: proposalParts(row).tabs[proposalParts(row).index].title,
      saved: row.saved,
      view: () => c.navigate('view', row),
      edit: () => c.navigate('edit', row),
      remove: () => c.remove(row),
    })),
    ...[lease, repair].flatMap(group => group.rows.map(row => ({
      key: row.template + row.id,
      name: row.common.partyA.name || 'Khách hàng mới',
      cif: row.common.partyA.cif,
      label: group === repair ? 'Hồ sơ sửa chữa nhà' : TEMPLATE_BY_ID[row.template].label,
      part: (group === repair ? repairParts : leaseParts)[row.part],
      saved: row.saved,
      view: () => group.open(row, true),
      edit: () => group.open(row),
      remove: () => group.remove(row),
    }))),
    ...gn.rows.map((row) => ({
      key: row.id,
      name: row.payload.common.partyA.name || 'Khách hàng mới',
      cif: row.payload.common.partyA.cif,
      label: 'Hồ sơ giải ngân',
      part: sections[row.payload.part],
      saved: Date.parse(row.updated_at),
      view: () => gn.open(row, true),
      edit: () => gn.open(row),
      remove: () => gn.remove(row),
    })),
  ]
    .sort((a, b) => b.saved - a.saved);
  const loading = c.legacy.loadingCustomers || gn.loading || lease.loading || repair.loading;
  return (
    <div className="p-4 sm:p-7">
      <header className="flex items-center justify-between gap-3 mb-6">
        <h1 className="text-xl font-bold">Tổng quan</h1>
        <Button
          className="h-10 shrink-0 whitespace-nowrap rounded-lg! px-4! text-sm! flex-row! flex-nowrap!"
          leftIcon={<Plus size={17} />}
          onClick={() => c.openForm('BM11')}
        >
          Tạo mới
        </Button>
      </header>
      <section className="rounded-xl border border-line bg-panel">
        {repair.error && <Button onClick={repair.retry}>Thử lại</Button>}
        {lease.error && <Button onClick={lease.retry}>Thử lại</Button>}
        {gn.error && (
          <div role="alert" className="text-neg p-4">
            {gn.error} <Button onClick={gn.retry}>Thử lại</Button>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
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
              {rows.map((row, index) => (
                <tr key={row.key} className="border-b border-line last:border-0 hover:bg-surface">
                  <td className="px-4 py-4 tabular-nums">{index + 1}</td>
                  <td className="px-4 tabular-nums">{row.cif || '—'}</td>
                  <td className="px-4 font-semibold">{row.name}</td>
                  <td className="px-4">{row.label}</td>
                  <td className="px-4">{row.part}</td>
                  <td className="px-4">{new Date(row.saved).toLocaleString('vi-VN')}</td>
                  <td className="px-3">
                    <div className="flex">
                      <Button aria-label="Sửa" variant="ghost" onClick={row.edit}><Pencil size={16}/></Button>
                      <Button aria-label="Xem" variant="ghost" onClick={row.view}><Eye size={16}/></Button>
                      <Button aria-label="Xóa" disabled={gn.busy || lease.busy || repair.busy} variant="ghost" className="text-neg!" onClick={row.remove}><Trash2 size={16}/></Button>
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
          !repair.error && !lease.error && !gn.error &&
          !c.error &&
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
