import { FilePenLine, Plus, Eye, Pencil, Trash2, Copy } from 'lucide-react';
import type { DocsState } from '../../../hooks/useDocsWorkspace';
import { formTitle, proposalParts } from '../../../lib/appraisal/reportParts';
import { sections } from '../../../lib/disbursement/draft';
import { Button } from '../../ui/Button';

export function Overview({ c }: { c: DocsState }) {
  const { gn, filter, setFilter } = c;
  const rows = [
    ...c.rows.map((row) => ({
      key: row.id,
      kind: 'form',
      name: row.name,
      cif: row.cif,
      label: formTitle(row.form ?? 'BM11'),
      amount: '',
      part: proposalParts(row).tabs[proposalParts(row).index].title,
      saved: row.saved,
      copy: undefined,
      view: () => c.navigate('view', row),
      edit: () => c.navigate('edit', row),
      remove: () => c.remove(row),
    })),
    ...gn.rows.map((row) => ({
      key: row.id,
      kind: 'draw',
      name: row.payload.common.partyA.name || 'Khách hàng mới',
      cif: row.payload.common.partyA.cif,
      label: 'Hồ sơ giải ngân',
      amount: row.payload.common.disbursementAmount,
      part: sections[row.payload.part],
      saved: Date.parse(row.updated_at),
      view: () => gn.open(row, true),
      edit: () => gn.open(row),
      copy: () => gn.copy(row),
      remove: () => gn.remove(row),
    })),
  ]
    .filter((r) => filter === 'all' || r.kind === filter)
    .sort((a, b) => b.saved - a.saved);
  const loading = c.legacy.loadingCustomers || gn.loading;
  return (
    <div className="p-4 sm:p-7">
      <header className="flex items-center justify-between gap-3 mb-6">
        <h1 className="text-xl font-bold">Tổng quan</h1>
        <Button
          className="h-10 shrink-0 whitespace-nowrap rounded-lg! px-4! text-sm! flex-row! flex-nowrap!"
          leftIcon={<Plus size={17} />}
          onClick={() => c.openForm(filter === 'draw' ? 'giai_ngan' : 'BM11')}
        >
          Tạo mới
        </Button>
      </header>
      <section className="rounded-xl border border-line bg-panel">
        <div className="flex items-center justify-between gap-2 flex-wrap p-5">
          <h2 className="font-semibold text-base">Biểu mẫu đang soạn</h2>
          <select
            aria-label="Lọc loại hồ sơ"
            className="bg-surface border border-line rounded-lg p-2"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">Tất cả hồ sơ</option>
            <option value="draw">Giải ngân</option>
            <option value="form">Thẩm định và phê duyệt</option>
          </select>
        </div>
        {gn.error && (
          <div role="alert" className="text-neg p-4">
            {gn.error} <Button onClick={gn.retry}>Thử lại</Button>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="border-y border-line bg-surface text-ink-muted text-xs">
              <tr>
                {['Khách hàng', 'Biểu mẫu', 'Số tiền GN', 'Phần đang nhập', 'Lưu lần cuối', 'Thao tác'].map(
                  (h) => (
                    <th className="py-3 px-4" key={h}>
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} className="border-b border-line last:border-0 hover:bg-surface">
                  <td className="px-4 py-4">
                    <strong>{row.name}</strong>
                    <div className="text-xs text-ink-muted">{row.cif}</div>
                  </td>
                  <td className="px-4">{row.label}</td>
                  <td className="px-4 text-right tabular-nums">{row.amount}</td>
                  <td className="px-4">{row.part}</td>
                  <td className="px-4">{new Date(row.saved).toLocaleString('vi-VN')}</td>
                  <td className="px-3">
                    <div className="flex">
                      <Button leftIcon={<Eye size={16} />} variant="ghost" onClick={row.view}>
                        Xem
                      </Button>
                      <Button leftIcon={<Pencil size={16} />} variant="ghost" onClick={row.edit}>
                        Sửa
                      </Button>
                      {row.copy && (
                        <Button leftIcon={<Copy size={16} />} variant="ghost" onClick={row.copy}>
                          Nhân bản
                        </Button>
                      )}
                      <Button
                        leftIcon={<Trash2 size={16} />}
                        disabled={gn.busy}
                        variant="ghost"
                        className="text-neg!"
                        onClick={row.remove}
                      >
                        Xóa
                      </Button>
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
          !gn.error &&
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
