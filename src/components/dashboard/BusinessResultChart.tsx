import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { KqkdSheet } from '../../types/businessResult';
import { cellValue, periodColumns, visibleRows } from '../../lib/businessResult/sheet';

const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

export function BusinessResultChart({ sheet }: { sheet: KqkdSheet }) {
  const [selected, setSelected] = useState('');
  const periods = periodColumns(sheet);
  const rows = visibleRows(sheet).filter(row => !row.sub && periods.some(period => cellValue(sheet, row, period) !== null));
  const metric = rows.find(row => row.id === selected) ?? rows[0];
  if (!metric) return null;

  const data = periods.map(period => ({ period: period.label, value: cellValue(sheet, metric, period) }));
  return (
    <section className="border-b border-line px-4 pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">Biến động kết quả kinh doanh</h4>
        <select aria-label="Chỉ tiêu kinh doanh" className="max-w-full rounded-md border border-line bg-panel px-2 py-1 text-sm"
          value={metric.id} onChange={event => setSelected(event.target.value)}>
          {rows.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}
        </select>
      </div>
      <div className="h-56 min-w-0 text-xs">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 12, right: 8 }}>
            <CartesianGrid vertical={false} stroke="var(--color-line)" />
            <XAxis dataKey="period" tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }} />
            <YAxis tickFormatter={value => number.format(value)} tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }} />
            <Tooltip formatter={value => [`${number.format(Number(value))} ${metric.unit}`, metric.label]}
              contentStyle={{ background: 'var(--color-panel)', borderColor: 'var(--color-line)', color: 'var(--color-ink)' }} />
            <Bar dataKey="value" fill="var(--color-accent)" isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
