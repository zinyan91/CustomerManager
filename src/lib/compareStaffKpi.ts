import { foldSearch } from './textFold';
import { reconciliationColumns } from './kpiReconciliationColumns';
import { formatDecimalWith, formatPercentWith, type FormatSettings } from './formatSettings';
import type { readReconciliation } from './kpiReconciliation';

type Report = Awaited<ReturnType<typeof readReconciliation>>;
type Value = string | number | null;

export function compareStaffKpi(reports: Report[], months: string[], name: string, settings: FormatSettings) {
  const available = reports.map(r => r.month).sort();
  const periods = months.length ? [...new Set(months)].sort() : available.slice(-3);
  const selected = reports.filter(r => periods.includes(r.month)).sort((a,b) => a.month.localeCompare(b.month));
  if (!selected.length) return { chuaCoDuLieu: periods, thangDaLuu: available };

  const staff = new Map<string, { name: string; values: Map<string, Map<string, Value>> }>();
  const labels = new Set<string>();
  for (const report of selected) {
    const columns = (['data', 'scores'] as const).flatMap(tab => reconciliationColumns(report.labels, tab))
      .filter(col => col.index !== 0);
    for (const col of columns) labels.add(col.label);
    for (const row of report.data) {
      const id = String(row[1]).trim();
      if (!staff.has(id)) staff.set(id, { name: String(row[0]), values: new Map() });
      const person = staff.get(id)!;
      person.name = String(row[0]);
      person.values.set(report.month, new Map(columns.map(({ index, label }) =>
        [label, row[index] === '' ? null : row[index] ?? null])));
    }
  }

  const query = foldSearch(name);
  const people = [...staff.values()];
  const exact = people.filter(person => foldSearch(person.name) === query);
  const matches = exact.length ? exact : people.filter(person => foldSearch(person.name).includes(query));
  if (!matches.length) return { khongTimThay: name, thang: periods, thangDaLuu: available };
  if (query && matches.length > 1) return { canLamRoHoTen: matches.map(person => person.name), thang: periods };

  return {
    thang: periods,
    thangChuaNap: periods.filter(month => !available.includes(month)),
    nhanSu: matches.map(person => ({
      hoTen: person.name,
      theoThang: periods.map((month, i) => {
        const current = person.values.get(month);
        if (!current) return { thang: month, trangThai: available.includes(month) ? 'Không có nhân sự trong kỳ' : 'Chưa nạp kỳ' };
        const previous = person.values.get(periods[i-1]);
        const giaTri: Record<string, Value> = {};
        const chenhLech: Record<string, string> = {};
        for (const label of labels) {
          const value = current.get(label) ?? null;
          const old = previous?.get(label);
          const percent = label.startsWith('%');
          const format = percent ? formatPercentWith : formatDecimalWith;
          giaTri[label] = typeof value === 'number' ? format(value, settings) : value;
          if (typeof value === 'number' && typeof old === 'number')
            chenhLech[label] = format(value - old, settings).replace(/%$/, ' điểm %');
        }
        return { thang: month, giaTri, ...(previous && { soVoi: periods[i-1], chenhLech }) };
      }),
    })),
  };
}
