import { saveCanvas } from './saveCanvas';
import { metricCard } from './metricCard';
import type { ResultMetric } from './resultOverview';

export async function exportCards(metrics: ResultMetric[], date: string, format: 'png' | 'pdf') {
  const pdf = format === 'pdf';
  const cols = pdf ? 2 : 3;
  const width = cols * 390 + 14;
  const height = 86 + Math.ceil(metrics.length / cols) * 328;
  const canvas = document.createElement('canvas');
  canvas.width = width * 3;
  canvas.height = height * 3;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không thể tạo ảnh báo cáo.');
  ctx.scale(3, 3);
  const ink = '#142743';
  const muted = '#475976';
  function box(x: number, y: number, w: number, h: number, color: string, radius = 8) {
    ctx!.fillStyle = color;
    ctx!.beginPath();
    ctx!.roundRect(x, y, w, h, radius);
    ctx!.fill();
  }
  function text(value: string, x: number, y: number, size: number, max: number, color = ink, weight = 700) {
    ctx!.font = weight + ' ' + size + 'px Arial';
    ctx!.fillStyle = color;
    ctx!.fillText(value, x, y, max);
  }
  box(0, 0, width, height, '#f1f5fa', 0);
  text('Báo cáo kế hoạch kinh doanh - TTKD Nguyễn Ảnh Thủ', 22, 32, 26, width - 44);
  text('Kỳ báo cáo: ' + date.split('-').reverse().join('/'), 22, 60, 18, width - 44, muted, 400);
  metrics.map(metricCard).forEach((m, i) => {
    const accent = ['#245bc0', '#c4510a', '#007d73', '#7441bd'][i % 4];
    ctx.save();
    ctx.translate(16 + i % cols * 390, 76 + Math.floor(i / cols) * 328);
    box(0, 0, 372, 310, accent, 12);
    box(1, 5, 370, 304, '#ffffff', 11);
    text(m.label.toUpperCase(), 18, 34, 17, 336, accent);
    text(m.actual + ' ' + m.unit, 18, 71, 28, 336);
    text('Kế hoạch năm  ' + m.plan, 18, 98, 16, 336, muted, 400);
    m.items.forEach((item, j) => {
      const x = 18 + j % 2 * 172;
      const y = 114 + Math.floor(j / 2) * 68;
      box(x, y, 164, 61, '#eff3f9');
      text(item.label, x + 10, y + 21, 14, 144, muted, 400);
      text(item.text, x + 10, y + 46, 19, 144, item.color === 'positive' ? '#007443' : item.color === 'negative' ? '#bf153b' : ink);
    });
    text('Hoàn thành kế hoạch', 18, 270, 15, 220, muted, 400);
    ctx.textAlign = 'right';
    text(m.percent, 354, 270, 17, 110);
    box(18, 282, 336, 8, '#dfe6ef');
    if (m.progress) box(18, 282, 336 * m.progress / 100, 8, accent);
    ctx.restore();
  });
  return saveCanvas(canvas, 'KQKD_' + date, format);
}
