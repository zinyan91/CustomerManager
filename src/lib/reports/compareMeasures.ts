export interface Measure {
  name: string;
  unit: string;
  value: number | null;
}

export function selectPeriods(available: string[], requested: string[]) {
  const dates = [...new Set(available)].sort();
  const byMonth = new Map(dates.map(day => [day.slice(0,7), day]));
  const keys = requested.length ? [...new Set(requested)].sort() : [...byMonth.keys()].slice(-2);
  return keys.map(key => ({
    key,
    nearest: dates.findLast(day => day < key),
    day: key.length === 7 ? byMonth.get(key) : dates.find(day => day === key),
  }));
}

const rounded = (n: number) => Number(n.toFixed(8));

export function compareMeasures(periods: ReturnType<typeof selectPeriods>, series: Map<string, Measure[]>) {
  return periods.map(({ key, day, nearest }, index) => {
    if (!day) return { ky: key, thieuDuLieu: true, mocTruocGanNhat: nearest };
    const before = periods[index-1]?.day;
    const previous = before ? series.get(before) : undefined;
    const current = series.get(day) ?? [];
    const chiTieu = current.map(({ name, unit, value }, i) => {
      const old = previous?.[i];
      const base = { ten: name, donVi: unit, giaTri: value };
      if (!old || old.name !== name || old.unit !== unit || old.value === null || value === null) return base;
      const delta = rounded(value - old.value);
      return { ...base, chenhLech: delta, xuHuong: delta > 0 ? 'tăng' : delta < 0 ? 'giảm' : 'không đổi',
        ...(unit === '%' ? { donViChenhLech: 'điểm phần trăm' }
          : old.value > 0 ? { thayDoiPhanTram: rounded(delta / old.value * 100) } : {}) };
    });
    return { ky: day, soVoi: before, chiTieu };
  });
}
