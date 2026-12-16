import { RBO_KPI_RANKS, RBO_KPI_REFERENCE } from '../../lib/rboKpiReference';

const number = new Intl.NumberFormat('vi-VN');

export function RboKpiReferenceTable() {
  return <section className="min-w-0 bg-panel text-ink">
    <h1 id="rbo-kpi-reference" className="pb-4 text-lg font-semibold">
      Tra cứu chỉ tiêu KPI theo cấp bậc RBO
    </h1>
    <div className="overflow-x-auto border-t border-line" role="region" aria-labelledby="rbo-kpi-reference" tabIndex={0}>
      <table className="w-full text-left text-sm" aria-labelledby="rbo-kpi-reference">
        <thead className="bg-surface text-ink-muted">
          <tr>
            <th scope="col" className="sticky left-0 bg-surface px-4 py-2 font-medium">Chỉ tiêu</th>
            <th scope="col" className="whitespace-nowrap px-4 py-2 font-medium">Đơn vị</th>
            {RBO_KPI_RANKS.map(rank => <th key={rank} scope="col" className="px-4 py-2 text-right font-medium">{rank}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {RBO_KPI_REFERENCE.map(({ label, unit, targets }) => <tr key={label}>
            <th scope="row" className="sticky left-0 min-w-36 bg-panel px-4 py-2 font-medium">{label}</th>
            <td className="whitespace-nowrap px-4 py-2 text-ink-muted">{unit}</td>
            {targets.map((amount, index) => <td key={RBO_KPI_RANKS[index]} className="px-4 py-2 text-right tabular-nums">
              {number.format(amount)}
            </td>)}
          </tr>)}
        </tbody>
      </table>
    </div>
  </section>;
}
