import { useMemo, useState } from 'react';
import { foldVi } from '../../lib/textFold';
import { fmtMoney } from '../../lib/utils';
import type { CardPortfolioRow } from '../../lib/cardReport';
import type { CardContract } from '../../types';
import { Input } from '../ui/Field';
import { Button } from '../ui/Button';

const HEADERS = ['CIF', 'Khách hàng', 'Số hợp đồng', 'Sản phẩm thẻ', 'Trạng thái', 'Mã loại thẻ', 'Hạn mức', 'Chính sách', 'Thao tác'];

interface Props {
  rows: readonly CardPortfolioRow[];
  selectedCustomerId: number | null;
  onSelectCustomer: (id: number) => void;
  onEditContract?: (contract: CardContract) => void;
  onDeleteContract?: (contract: CardContract) => void;
  onSaveNumber?: (id: string, value: string) => Promise<boolean>;
}

export function CardReportTable({ rows, selectedCustomerId, onSelectCustomer, onEditContract, onDeleteContract, onSaveNumber }: Props) {
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<{ id: string; value: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const filtered = useMemo(() => {
    const key = foldVi(query.trim());
    return rows.filter(row => foldVi([
      row.cif, row.cif.padStart(9, '0'), row.name, row.product, row.contractNumber, row.status, row.plasticCode, row.policy,
    ].join(' ')).includes(key));
  }, [rows, query]);

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <label className="grid w-full gap-1 text-xs font-medium sm:w-72">
          <span>Tìm thẻ</span>
          <Input type="search" value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <span className="text-xs tabular-nums text-ink-muted">{filtered.length}/{rows.length} dòng</span>
      </div>
      <div className="report-table-scroll rounded-lg border border-line">
        <table aria-label="Danh sách hợp đồng và thẻ" className="w-full text-left text-xs">
          <thead className="bg-panel-muted">
            <tr>
              {HEADERS.map((title, index) => (
                <th key={title} scope="col" className={`px-3 py-2.5 font-semibold ${index === 6 ? 'text-right' : ''}`}>{title}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.map(row => (
              <tr key={row.id}>
                <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{row.cif ? row.cif.padStart(9, '0') : '—'}</td>
                <th scope="row" className="min-w-32 px-3 py-2.5 font-medium">
                  {!selectedCustomerId && row.customerId !== null
                    ? <button type="button" className="text-left text-accent hover:underline"
                      onClick={() => onSelectCustomer(row.customerId!)}>{row.name}</button>
                    : row.name || '—'}
                </th>
                <td className="min-w-32 whitespace-nowrap px-3 py-2.5">{row.contractNumber ?? ''}</td>
                <td className="min-w-32 px-3 py-2.5">{row.product || '—'}</td>
                <td className="px-3 py-2.5">{row.status || '—'}</td>
                <td className="min-w-32 px-3 py-2.5">{row.plasticCode || '—'}</td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">{row.limit === null ? '—' : fmtMoney(row.limit)}</td>
                <td className="min-w-36 px-3 py-2.5">{row.policy || '—'}</td>
                <td className="px-3 py-2.5">
                  {selectedCustomerId !== null && row.contract && onEditContract && onDeleteContract && (
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => onEditContract(row.contract!)}>Sửa HĐ</Button>
                      <Button size="sm" variant="ghost" onClick={() => onDeleteContract(row.contract!)}>Xóa HĐ</Button>
                    </div>
                  )}
                  {row.imported && onSaveNumber && (editing?.id === row.imported.CardId
                    ? <form className="flex min-w-60 items-center gap-1" onSubmit={async event => {
                      event.preventDefault();
                      if (saving) return;
                      setSaving(true);
                      try {
                        if (await onSaveNumber(editing.id, editing.value)) setEditing(null);
                      } finally {
                        setSaving(false);
                      }
                    }}>
                      <Input aria-label="Số hợp đồng thẻ" value={editing.value} autoFocus
                        onChange={event => setEditing({ id: editing.id, value: event.target.value })} />
                      <Button size="sm" type="submit" loading={saving}>Lưu</Button>
                      <Button size="sm" variant="ghost" disabled={saving} onClick={() => setEditing(null)}>Hủy</Button>
                    </form>
                    : <Button size="sm" variant="ghost" onClick={() => setEditing({ id: row.imported!.CardId, value: row.contractNumber ?? '' })}>
                      {row.contractNumber ? 'Đổi số HĐ' : 'Nhập số HĐ'}
                    </Button>)}
                </td>
              </tr>
            ))}
            {!filtered.length && (
              <tr><td colSpan={HEADERS.length} className="p-4 text-center text-ink-muted">Không có thẻ phù hợp.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
