import type { Team } from '../../types/team';
import type { KpiTargetsData } from '../../types/kpi';
import { useDepartmentKpi, type CurrentReport } from '../../hooks/useDepartmentKpi';
import { formatKpiCompletion } from '../../lib/kpiDashboard';
import { LoadingState } from '../ui/FeedbackStates';

const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

export function DepartmentKpiTable({ teams, targets, report, month }: {
  teams: Team[]; targets: KpiTargetsData; report: CurrentReport; month: string;
}) {
  const state = useDepartmentKpi(teams, targets, report);
  return <section className="min-w-0 space-y-3">
    <h2 className="font-semibold">Tổng KPI phòng · {month.slice(5)}/{month.slice(0, 4)}</h2>
    {!state ? <LoadingState /> : state.error ? <p role="alert" className="text-neg">{state.error}</p>
      : !state.rows?.length ? <p>Chưa có chỉ tiêu.</p>
        : <div className="overflow-x-auto border border-line">
          <table className="w-full text-right text-sm tabular-nums" aria-label="Tổng KPI phòng">
            <thead className="bg-surface"><tr>
              <th className="p-3 text-left">Chỉ tiêu</th><th className="p-3">Đơn vị</th>
              <th className="p-3">Kế hoạch</th><th className="p-3">Thực hiện</th><th className="p-3">Hoàn thành</th>
            </tr></thead>
            <tbody className="divide-y divide-line">{state.rows.map(({ definition, target, actual, completion, reason }) =>
              <tr key={definition.Code}>
                <th scope="row" className="min-w-40 p-3 text-left font-medium">{definition.Name}</th>
                <td className="p-3">{definition.Unit === 'VND' ? 'VND' : 'Số lượng'}</td>
                <td className="p-3">{target === null ? '—' : number.format(target)}</td>
                <td className="p-3">{actual === null ? '—' : number.format(actual)}</td>
                <td className="min-w-40 p-3">{reason ?? formatKpiCompletion(completion)}</td>
              </tr>)}</tbody>
          </table>
        </div>}
  </section>;
}
