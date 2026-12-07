import { useMemo, useState } from 'react';
import { foldVi } from '../../lib/textFold';
import { fmtMoney } from '../../lib/utils';
import type { CardReportRow } from '../../lib/cardReport';
import { Input } from '../ui/Field';

const HEADERS = ['CIF', 'Khách hàng', 'Sản phẩm thẻ', 'Trạng thái', 'Mã loại thẻ', 'Hạn mức', 'Chính sách'];

export function CardReportTable({ rows }: { rows: readonly CardReportRow[] }) {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const key = foldVi(query.trim());
    return rows.filter(row => foldVi([
      row.cif, row.customerName, row.productPlan, row.productName, row.status,
      row.plasticCode, row.policyCode, row.policyName,
    ].join(' ')).includes(key));
  }, [rows, query]);

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <label className="grid w-full gap-1 text-xs font-medium sm:w-72">
          <span>Tìm thẻ</span>
          <Input type="search" value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <span className="text-xs tabular-nums text-ink-muted">{filtered.length}/{rows.length} thẻ</span>
      </div>
      <div className="report-table-scroll rounded-lg border border-line">
        <table aria-label="Danh sách thẻ trong file" className="w-full text-left text-xs">
          <thead className="bg-panel-muted">
            <tr>
              {HEADERS.map((title, index) => (
                <th key={title} scope="col" className={`px-3 py-2.5 font-semibold ${index === 5 ? 'text-right' : ''}`}>{title}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.map((row, index) => (
              <tr key={index}>
                <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{row.cif || '—'}</td>
                <th scope="row" className="min-w-32 px-3 py-2.5 font-medium">{row.customerName || '—'}</th>
                <td className="min-w-32 px-3 py-2.5">
                  <div>{row.productName || row.productPlan || '—'}</div>
                  {row.productName && <div className="text-ink-muted">{row.productPlan}</div>}
                </td>
                <td className="px-3 py-2.5">{row.status || '—'}</td>
                <td className="min-w-32 px-3 py-2.5">{row.plasticCode || '—'}</td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">{row.creditLimit === null ? '—' : fmtMoney(row.creditLimit)}</td>
                <td className="min-w-36 px-3 py-2.5">
                  <div>{row.policyName || row.policyCode || '—'}</div>
                  {row.policyName && <div className="break-all text-ink-muted">{row.policyCode}</div>}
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
