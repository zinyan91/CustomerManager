import { useState } from 'react';
import type { KqkdSheet } from '../../types/businessResult';
import { gapCompletion } from '../../lib/businessResult/gapCompletion';

const percentLabel = new Intl.NumberFormat('vi-VN', { style: 'percent', maximumFractionDigits: 1 });
const formatPercent = (value: number) => percentLabel.format(value / 100);

function gapBarTone(percent: number): { bar: string; text: string } {
  if (percent < 0) return { bar: 'bg-neg', text: 'text-neg' };
  if (percent >= 100) return { bar: 'bg-pos', text: 'text-pos' };
  if (percent >= 70) return { bar: 'bg-accent', text: 'text-accent' };
  return { bar: 'bg-warn', text: 'text-warn' };
}

export function BusinessResultGapChart({ sheet, hiddenColumns }: { sheet: KqkdSheet; hiddenColumns?: ReadonlySet<string> }) {
  const [selected, setSelected] = useState('');
  const gaps = sheet.columns.filter(column => column.kind === 'gap' && !hiddenColumns?.has(column.id));
  const gap = gaps.find(column => column.id === selected) ?? gaps.at(-1);
  const points = gap ? gapCompletion(sheet, gap.id) : [];
  const upper = Math.max(100, ...points.map(point => point.percent));
  const position = (value: number) => Math.max(0, value) / upper * 100;
  const target = position(100);

  return (
    <section aria-label="Tỷ lệ hoàn thành kế hoạch" className="min-w-0 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">Tỷ lệ hoàn thành kế hoạch</h4>
        {gap && gaps.length > 1 && (
          <select aria-label="Cột GAP" className="max-w-full rounded-md border border-line bg-panel px-2 py-1 text-sm"
            value={gap.id} onChange={event => setSelected(event.target.value)}>
            {gaps.map(column => <option key={column.id} value={column.id}>{column.label}</option>)}
          </select>
        )}
        {gap && gaps.length === 1 && <span className="text-xs text-ink-muted">{gap.label}</span>}
      </div>
      {!points.length ? <p className="py-4 text-sm text-ink-muted">Chưa có chỉ tiêu đủ số liệu thực hiện và kế hoạch.</p> : (
        <>
          <div className="relative mx-1 mt-3 h-5 text-xs tabular-nums text-ink-muted">
            <span className="absolute left-0">0%</span>
            <span className="absolute -translate-x-full whitespace-nowrap" style={{ left: `${target}%` }}>100%</span>
          </div>
          <ul className="space-y-2">
            {points.map(point => {
              const tone = gapBarTone(point.percent);
              return (
                <li key={point.id} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="font-medium">{point.label}</span>
                    <span className={`shrink-0 font-mono font-semibold tabular-nums ${tone.text}`}>{formatPercent(point.percent)}</span>
                  </div>
                  <div aria-hidden="true" className="relative mx-1 h-2 rounded bg-panel-muted">
                    <span className={`absolute inset-y-0 left-0 rounded ${tone.bar}`}
                      style={{ width: `${position(point.percent)}%` }} />
                    <span className="absolute inset-y-0 border-l border-dashed border-ink-muted" style={{ left: `${target}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
