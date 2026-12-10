import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { KqkdSheet } from '../../types/businessResult';
import { cellValue, periodColumns, visibleRows } from '../../lib/businessResult/sheet';

const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

function metricBarFill(id: string, label: string): string {
  const normalizedId = id.toLowerCase();
  const normalizedLabel = label.toLowerCase();
  if (normalizedId.includes('huydong') || normalizedId.includes('casa') || normalizedLabel.includes('huy động')) {
    return 'var(--color-kpi-collateral)';
  }
  if (
    normalizedId.includes('loinhuan') ||
    normalizedId.includes('thunhap') ||
    normalizedId.includes('toi') ||
    normalizedLabel.includes('lợi nhuận') ||
    normalizedLabel.includes('thu nhập') ||
    normalizedLabel.includes('toi')
  ) {
    return 'var(--color-pos)';
  }
  if (normalizedId.includes('the') || /\bthẻ\b/i.test(label)) {
    return 'var(--color-kpi-card)';
  }
  return 'var(--color-accent)';
}

export function BusinessResultChart({ sheet, hiddenColumns }: { sheet: KqkdSheet; hiddenColumns?: ReadonlySet<string> }) {
  const [selected, setSelected] = useState('');
  const periods = periodColumns(sheet).filter(period => !hiddenColumns?.has(period.id));
  const rows = visibleRows(sheet).filter(row => !row.sub && periods.some(period => cellValue(sheet, row, period) !== null));
  const metric = rows.find(row => row.id === selected) ?? rows[0];
  if (!metric) return null;

  const data = periods.map(period => ({ period: period.label, value: cellValue(sheet, metric, period) }));
  return (
    <section className="px-4 py-3">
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
            <Bar dataKey="value" fill={metricBarFill(metric.id, metric.label)} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
