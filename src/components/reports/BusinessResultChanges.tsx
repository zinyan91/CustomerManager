import { useState } from 'react';
import type { KqkdSheet } from '../../types/businessResult';
import { changes, weekChart } from '../../lib/businessResult/comparison';
import { formatKqkdNumber, visibleRows } from '../../lib/businessResult/sheet';
import { fmtDecimals } from '../../lib/utils';

export function BusinessResultChanges({ sheet }: { sheet: KqkdSheet }) {
  const [id, setId] = useState('duNo');
  const rows = visibleRows(sheet);
  const row = rows.find(r => r.id === id) ?? rows[0];
  if (!row) return null;
  const months = changes(sheet, row, 'month').map(({ date, delta }) => ({
    label: date.slice(5, 7) + '/' + date.slice(0, 4), delta,
  }));

  return (
    <section aria-label="Biểu đồ chênh lệch" className="space-y-3 p-4 text-sm text-ink">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold">Chênh lệch</h3>
        <select aria-label="Chỉ tiêu so sánh" value={row.id} onChange={e => setId(e.target.value)}
          className="min-h-9 max-w-full rounded-md border border-line bg-panel px-2">
          {rows.map(r => <option key={r.id} value={r.id}>{r.label} {r.unit && '(' + r.unit + ')'}</option>)}
        </select>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <ChangeBars {...weekChart(sheet, row)} />
        <ChangeBars title="3 tháng gần nhất" data={months} />
      </div>
    </section>
  );
}

function ChangeBars({ title, data }: ReturnType<typeof weekChart>) {
  const scale = Math.max(...data.map(p => Math.abs(p.delta ?? 0))) || 1;
  return (
    <section className="min-w-0 space-y-2 border-t border-line pt-3">
      <h4 className="font-semibold">{title}</h4>
      {!data.length && <p className="text-ink-muted">Chưa đủ hai mốc để so sánh.</p>}
      <ol className="grid grid-cols-[auto_1fr_auto] gap-x-3 tabular-nums">
        {data.map(({ label, delta }) => (
          <li key={label} className="col-span-full grid grid-cols-subgrid items-center py-2">
            <span className="text-[13px] text-ink-muted">{label}</span>
            <div aria-hidden="true" className="h-3 rounded-sm bg-panel-muted sm:h-4">
              {delta !== null && (
                <div className={delta < 0 ? 'h-full rounded-sm bg-neg' : 'h-full rounded-sm bg-pos'}
                  style={{ width: Math.abs(delta) / scale * 100 + '%' }} />
              )}
            </div>
            <strong className="text-right font-semibold">
              {delta === null ? '—' : (
                <>{delta < 0 ? '−' : delta > 0 ? '+' : ''}{formatKqkdNumber(Math.abs(delta), (n, d) => fmtDecimals(n, d, ''))}</>
              )}
            </strong>
          </li>
        ))}
      </ol>
    </section>
  );
}
