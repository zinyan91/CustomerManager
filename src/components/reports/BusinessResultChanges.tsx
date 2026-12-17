import { useState } from 'react';
import type { KqkdSheet } from '../../types/businessResult';
import { changes } from '../../lib/businessResult/comparison';
import { formatKqkdNumber, visibleRows } from '../../lib/businessResult/sheet';
import { fmtDecimals } from '../../lib/utils';

export function BusinessResultChanges({ sheet }: { sheet: KqkdSheet }) {
  const [mode, setMode] = useState<'week' | 'month'>('week');
  const [id, setId] = useState('duNo');
  const rows = visibleRows(sheet);
  const row = rows.find(r => r.id === id) ?? rows[0];
  if (!row) return null;
  const data = changes(sheet, row, mode);
  if (mode === 'month') data.reverse();
  const scale = Math.max(...data.map(p => Math.abs(p.delta))) || 1;
  return (
    <section aria-label="Biểu đồ chênh lệch" className="space-y-3 p-4 text-sm text-ink">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold">Chênh lệch</h3>
        <select aria-label="Chỉ tiêu so sánh" value={row.id} onChange={e => setId(e.target.value)}
          className="min-h-9 max-w-full rounded-md border border-line bg-panel px-2">
          {rows.map(r => <option key={r.id} value={r.id}>{r.label} {r.unit && '(' + r.unit + ')'}</option>)}
        </select>
        <div className="ml-auto flex rounded-md border border-line">
          {(['week', 'month'] as const).map(key => (
            <button key={key} type="button" aria-pressed={mode === key} onClick={() => setMode(key)}
              className="min-h-9 rounded-md px-4 aria-pressed:bg-accent aria-pressed:text-accent-ink">
              {key === 'week' ? 'Tuần' : 'Tháng'}
            </button>
          ))}
        </div>
      </div>
      {!data.length && <p className="text-ink-muted">Chưa đủ hai mốc để so sánh.</p>}
      <ol key={mode} className="grid max-h-[26rem] grid-cols-[1fr_auto] gap-x-4 overflow-y-auto tabular-nums sm:grid-cols-[auto_1fr_auto]">
        {data.map(({ from, to, delta }) => (
          <li key={to} className="col-span-full grid grid-cols-subgrid items-center gap-y-1 py-2">
            <span className="text-[13px] text-ink-muted">{from} → {to}</span>
            <div aria-hidden="true" className="col-span-full row-start-2 h-3 rounded-sm bg-panel-muted sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:h-4">
              <div className={delta < 0 ? 'h-full rounded-sm bg-neg' : 'h-full rounded-sm bg-pos'}
                style={{ width: Math.abs(delta) / scale * 100 + '%' }} />
            </div>
            <strong className="text-right font-semibold">
              {delta < 0 ? '−' : delta > 0 ? '+' : ''}{formatKqkdNumber(Math.abs(delta), (n, d) => fmtDecimals(n, d, ''))}
            </strong>
          </li>
        ))}
      </ol>
    </section>
  );
}
