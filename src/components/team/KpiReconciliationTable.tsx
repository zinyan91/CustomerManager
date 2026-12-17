import { useKpiReconciliation } from '../../hooks/useKpiReconciliation';
import { Select } from '../ui/Field';

import { useFormatSettings } from '../../context/FormatSettingsContext';
import { formatDecimalWith, formatPercentWith } from '../../lib/formatSettings';
import { reconciliationColumns } from '../../lib/kpiReconciliationColumns';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/Tabs';
export function KpiReconciliationTable({ teamId }: { teamId: string }) {
  const { formatSettings } = useFormatSettings();
  const { load, loading, error, reports, setMonth, report } = useKpiReconciliation(teamId);
  return <section className="min-w-0 space-y-3 px-3">
    <div className="flex flex-wrap items-center gap-3">
      <h2 className="text-sm font-bold">Nhân sự và KPI Nguyễn Ảnh Thủ</h2>
      <label className="relative cursor-pointer overflow-hidden rounded-[var(--r-control)] border border-line px-3 py-2 text-sm focus-within:ring-2">
        {loading ? 'Đang đọc…' : 'Nhập và lưu KPI'}
        <input type="file" multiple accept=".xlsm,.xlsx" disabled={loading} className="absolute inset-0 w-full cursor-pointer opacity-0"
          onChange={event => { void load(Array.from(event.target.files ?? [])); event.target.value = ''; }} />
      </label>
      {report && <div className="w-36"><Select aria-label="Tháng đối soát" value={report.month} onChange={event => setMonth(event.target.value)}>
        {reports.map(item => <option key={item.month} value={item.month}>{item.month.split('-').reverse().join('/')}</option>)}
      </Select></div>}
    </div>
    {error && <p role="alert">{error}</p>}
    {!loading && !error && !report && <p>Chưa có dữ liệu đối soát.</p>}
    {report && <Tabs defaultValue="data" className="space-y-3">
      <TabsList aria-label="Nội dung đối soát">
        <TabsTrigger value="data">Số liệu</TabsTrigger>
        <TabsTrigger value="scores">Điểm</TabsTrigger>
      </TabsList>
      {(['data', 'scores'] as const).map(tab => {
        const columns = reconciliationColumns(report.labels, tab);
        return <TabsContent key={tab} value={tab} className="overflow-x-auto rounded-[var(--r-control)] border border-line">
          <table aria-label={tab === 'data' ? 'Số liệu KPI' : 'Điểm KPI'} className="w-full text-xs tabular-nums">
            <thead><tr>{columns.map(({ label, index }) => <th key={label} scope="col"
              className={'border-b border-line bg-surface px-3 py-2 ' + (index === 0 ? 'sticky left-0 min-w-48 text-left' : 'min-w-36 text-right')}>
              {label}
            </th>)}</tr></thead>
            <tbody>{report.data.map(row => <tr key={row[1]} className="group border-b border-line last:border-0 hover:bg-accent-soft hover:font-bold hover:text-accent">
              {columns.map(({ label, index }) => {
                const value = row[index];
                const format = label.startsWith('%') ? formatPercentWith : formatDecimalWith;
                return <td key={label} className={'whitespace-nowrap px-3 py-2 ' +
                  (index === 0 ? 'sticky left-0 bg-surface font-semibold group-hover:bg-accent-soft group-hover:font-bold' : 'text-right')}>
                  {typeof value === 'number' ? format(value, formatSettings) : value || '—'}
                </td>;
              })}
            </tr>)}</tbody>
          </table>
        </TabsContent>;
      })}
    </Tabs>}
  </section>;
}
