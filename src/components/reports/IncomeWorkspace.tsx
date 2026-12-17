import { useState } from 'react';
import { IncomeCharts } from './IncomeCharts';
import * as Popover from '@radix-ui/react-popover';
import { Columns3 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useIncomeReports } from '../../hooks/useIncomeReports';
import { headings } from '../../lib/businessResult/incomeExpense';
import { importDateLabel } from '../../lib/businessResult/importFiles';
import { Button } from '../ui/Button';
import { LoadingState } from '../ui/FeedbackStates';
import { ReportTableViewport } from './ReportTableViewport';

const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 6 });
const indent = ['ps-0', 'ps-3', 'ps-6', 'ps-9', 'ps-12'];

export function IncomeWorkspace({ initialCharts = false }) {
  const { user } = useAuth();
  return <IncomeTable initialCharts={initialCharts} key={user?.id} userId={user?.id ?? ''} />;
}

function IncomeVisibility({ rows, toggle, showAll, columns, showAllColumns }: Pick<ReturnType<typeof useIncomeReports>, 'rows' | 'toggle' | 'showAll' | 'columns' | 'showAllColumns'>) {
  return <Popover.Root>
    <Popover.Trigger asChild>
      <Button size="sm" variant="secondary" leftIcon={<Columns3 className="size-3.5" />}>Hiển thị bảng</Button>
    </Popover.Trigger>
    <Popover.Portal>
      <Popover.Content aria-label="Hiển thị bảng" align="end" sideOffset={6}
        className="z-50 max-h-[min(80dvh,var(--radix-popover-content-available-height))] overflow-y-auto w-96 max-w-[calc(100vw-1rem)] rounded-lg border border-line bg-panel text-ink shadow-lg">
        <div className="flex items-center justify-between border-b border-line px-3 py-2">
          <span className="text-sm font-semibold">Cột hiển thị</span>
          <Button size="sm" variant="ghost" disabled={columns.every(column => column.visible)} onClick={showAllColumns}>Hiện tất cả cột</Button>
        </div>
        <div className="grid grid-cols-2 gap-x-1 p-2 sm:grid-cols-3">
          {columns.map(column => <label key={column.id} className="flex cursor-pointer items-center gap-2 rounded px-1 py-1.5 text-xs hover:bg-accent/15">
            <input type="checkbox" className="size-4 shrink-0 accent-accent"
              checked={column.visible} onChange={() => toggle(column.id)} />
            {column.label}
          </label>)}
        </div>
        <div className="flex items-center justify-between border-y border-line px-3 py-2">
          <span className="text-sm font-semibold">Dòng hiển thị</span>
          <Button size="sm" variant="ghost" disabled={rows.every(row => row.visible)} onClick={showAll}>Hiện tất cả dòng</Button>
        </div>
        <div className="p-1.5">
          {rows.map(row => <label key={row.id} className={`flex items-center gap-2 rounded py-1.5 text-xs hover:bg-accent/15 ${indent[row.depth]} ${row.inherited ? 'text-ink-muted' : 'cursor-pointer'} ${row.detail ? 'italic' : 'font-semibold'}`}>
            <input type="checkbox" className="size-4 shrink-0 accent-accent" disabled={row.inherited}
              checked={row.visible} onChange={() => toggle(row.id)} />
            {row.label}
          </label>)}
        </div>
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>;
}

function IncomeTable({ userId, initialCharts }: { userId: string; initialCharts: boolean }) {
  const [charts, setCharts] = useState(initialCharts);
  const c = useIncomeReports(userId);
  if (c.error) return <p className="p-4 text-neg" role="alert">{c.error}</p>;
  if (!c.reports || (!c.visibilityReady && !c.visibilityError)) return <LoadingState />;
  if (!c.report) return <p className="p-4 text-ink-muted">Chưa có báo cáo thu nhập và chi phí.</p>;
  return <section className="min-w-0 text-ink">
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        {c.reports.length === 1
          ? <h2 className="font-semibold">{c.report.unit} · {importDateLabel(c.report.day)}</h2>
          : <select aria-label="Kỳ và đơn vị" className="max-w-full rounded-md border border-line bg-surface p-2"
              value={c.key(c.report)} onChange={e => c.select(e.target.value)}>
              {c.reports.map(r => <option key={c.key(r)} value={c.key(r)}>{importDateLabel(r.day)} · {r.unit} ({r.code})</option>)}
            </select>}
        <span className="text-ink-muted">{charts ? 'Lũy kế năm · Triệu đồng' : 'ĐVT: đồng'}</span>
      </div>
      {!charts && c.visibilityReady && <IncomeVisibility rows={c.rows} toggle={c.toggle} showAll={c.showAll} columns={c.columns} showAllColumns={c.showAllColumns} />}
    </div>
    {c.visibilityError && <p role="alert" className="px-3 py-2 text-neg">{c.visibilityError}</p>}
    <div className="flex gap-1 px-3 text-sm font-semibold">
      {[false, true].map(mode => <button key={String(mode)} type="button" aria-pressed={mode === charts}
        onClick={() => setCharts(mode)}
        className="cursor-pointer border-b-2 border-transparent px-3 py-2.5 text-ink-muted hover:text-accent aria-pressed:border-accent aria-pressed:text-accent">
        {mode ? 'Biểu đồ' : 'Bảng chi tiết'}
      </button>)}
    </div>
    {charts ? <IncomeCharts report={c.report} /> : <ReportTableViewport label="Bảng thu nhập và chi phí" scrollKey={c.key(c.report)}>
      <table className="table-fintech w-full text-xs">
        <thead><tr>
          {[headings[0], ...c.visibleColumns.map(column => column.label)].map((h,i) => <th key={h} scope="col" className={i ? 'text-right' : 'sticky left-0 z-10 min-w-48 text-left md:min-w-80'}>{h}</th>)}
        </tr></thead>
        <tbody>{c.rows.filter(row => row.visible).map(row => {
          const tone = row.depth === 0 ? 'bg-panel-muted font-bold' : row.detail ? 'bg-panel italic' : 'bg-surface font-semibold';
          return <tr key={row.id} className={`${tone} hover:[&>td]:bg-[color-mix(in_srgb,var(--color-accent)_15%,var(--color-panel))]`}>
            <td className={`sticky left-0 z-[1] ${tone}`}>
              <div className={indent[row.depth]}>{row.label}</div>
            </td>
            {c.visibleColumns.map(({ id, index }) => <td key={id} className={`whitespace-nowrap text-right font-mono ${index === headings.length - 2 ? 'font-semibold' : ''}`}>{row.values[index] == null ? '—' : number.format(row.values[index])}</td>)}
          </tr>;
        })}</tbody>
      </table>
    </ReportTableViewport>}
  </section>;
}
