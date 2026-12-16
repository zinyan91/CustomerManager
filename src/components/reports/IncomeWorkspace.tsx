import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useIncomeReports } from '../../hooks/useIncomeReports';
import { headings } from '../../lib/businessResult/incomeExpense';
import { importDateLabel } from '../../lib/businessResult/importFiles';
import { LoadingState } from '../ui/FeedbackStates';

const number = new Intl.NumberFormat('vi-VN', {maximumFractionDigits: 6});

export function IncomeWorkspace() {
  const {user} = useAuth();
  return <IncomeTable key={user?.id} userId={user?.id ?? ''} />;
}

function IncomeTable({userId}: {userId:string}) {
  const c = useIncomeReports(userId);
  if (c.error) return <p className="p-4 text-neg" role="alert">{c.error}</p>;
  if (!c.reports) return <LoadingState />;
  if (!c.report) return <p className="p-4 text-ink-muted">Chưa có báo cáo thu nhập và chi phí.</p>;
  return <section className="min-w-0 text-ink">
    <div className="flex flex-wrap items-center gap-3 py-3">
      <select aria-label="Kỳ và đơn vị" className="max-w-full rounded-md border border-line bg-surface p-2"
        value={c.key(c.report)} onChange={e => c.select(e.target.value)}>
        {c.reports.map(r => <option key={c.key(r)} value={c.key(r)}>{importDateLabel(r.day)} · {r.unit} ({r.code})</option>)}
      </select>
      {c.count > 0 && <label className="flex items-center gap-2">
        <input type="checkbox" checked={c.showAll} onChange={e => c.setShowAll(e.target.checked)} />
        Hiện {c.count} dòng đã ẩn
      </label>}
      <span className="ml-auto text-ink-muted">Đơn vị tính (đồng)</span>
    </div>
    <div className="max-h-[70dvh] overflow-auto rounded-lg border border-line">
      <table className="w-full border-separate border-spacing-0 tabular-nums">
        <thead className="sticky top-0 z-10 bg-panel"><tr>
          {headings.map((h,i) => <th key={h} className={'border-b border-line bg-panel px-3 py-3 ' + (i ? 'min-w-32 text-right' : 'sticky left-0 min-w-52 text-left md:min-w-80')}>{h}</th>)}
        </tr></thead>
        <tbody>{c.rows.map(row => <tr key={row.id} className={row.hidden ? 'text-ink-muted' : /^[A-E]\d*\./.test(row.label) ? 'bg-panel font-bold' : 'bg-surface'}>
          <th scope="row" className="sticky left-0 border-b border-line bg-inherit text-left font-[inherit]">
            <button type="button" className="flex w-full items-center gap-2 p-2 text-left hover:text-accent"
              aria-label={(row.hidden ? 'Hiện ' : 'Ẩn ') + row.label} onClick={() => c.toggle(row.id)}>
              {row.hidden ? <Eye className="size-4 shrink-0" /> : <EyeOff className="size-4 shrink-0" />}{row.label}
            </button>
          </th>
          {row.values.map((v,i) => <td key={i} className="whitespace-nowrap border-b border-line px-3 text-right last:font-semibold">{v === null ? '—' : number.format(v)}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
  </section>;
}
