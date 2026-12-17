import type { ResultMetric } from './resultOverview';

export const fmt = (value: number | null) => value === null ? '—' : value.toLocaleString('vi-VN', { maximumFractionDigits: 3 });
export const signed = (value: number | null) => value === null ? '—' : (value > 0 ? '+' : '') + fmt(value);
export const tone = (value: number | null) => value === null ? '' : value > 0 ? 'positive' : value < 0 ? 'negative' : '';

export function metricCard(m: ResultMetric) {
  const items = ([['± Hôm trước', m.dayDelta], ['± Tuần trước', m.weekDelta], ['± Tháng trước', m.monthDelta]] as const)
    .map(([label, value]) => ({ label: String(label), text: signed(value), color: tone(value) }));
  items.push({
    label: m.gap !== null && m.gap < 0 ? 'Vượt kế hoạch' : 'Còn thiếu',
    text: m.gap === null ? '—' : fmt(Math.abs(m.gap)), color: '',
  });
  return {
    label: m.label, actual: fmt(m.actual), unit: m.unit, plan: fmt(m.plan) + ' ' + m.unit, items,
    percent: m.percent === null ? '—' : fmt(Math.round(m.percent * 10) / 10) + '%',
    progress: Math.max(0, Math.min(m.percent ?? 0, 100)),
  };
}

export const cardIds = ['huyDong', 'duNo', 'casa', 'the', 'baoHiem', 'soKh'];
export function selectCards(metrics: ResultMetric[], count = 6) {
  return cardIds.slice(0, count).flatMap(id => metrics.filter(m => m.id === id));
}
