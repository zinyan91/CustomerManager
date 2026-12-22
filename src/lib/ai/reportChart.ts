export function completionBars(headers: string[], rows: string[][]) {
  const index = headers.findIndex(h => /^(?:tỷ lệ |% )?hoàn thành(?: kế hoạch)?(?: \(%\))?$/iu.test(h));
  if (index < 1 || !rows.length || rows.length > 12) return [];
  const points = rows.flatMap(row => {
    const value = row[index]?.replaceAll('**', '').trim();
    if (!row[0] || !value || !/^\d{1,3}(?:[.,]\d{1,2})?\s*%$/.test(value)) return [];
    return [{ label: row[0].replaceAll('**', ''), value, rate: Number(value.replace('%', '').replace(',', '.')) }];
  });
  const max = Math.max(100, ...points.map(p => p.rate));
  return points.map(point => ({ ...point, width: 100 * point.rate / max, target: 10000 / max }));
}

export function changeTone(header: string, value: string) {
  if (!/^(Hôm trước|Tuần trước|Tháng trước) \(\d{2}\/\d{2}\/\d{4}\)$/.test(header)) return 'neutral';
  const n = Number(value.replaceAll('.', '').replace(',', '.'));
  return n > 0 ? 'increase' : n < 0 ? 'decrease' : 'neutral';
}
