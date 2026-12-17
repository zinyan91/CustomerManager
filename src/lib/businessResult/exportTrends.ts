import { signed } from './metricCard';
import { saveCanvas } from './saveCanvas';
import type { TrendReport } from './trends';

export function exportTrends(report: TrendReport, format: 'png' | 'pdf') {
  const cols = report.range === 'year' ? 1 : 2;
  const width = 1100;
  const cardWidth = (width - 32) / cols - 16;
  const cardHeight = cols === 1 ? 218 : 306;
  const height = 126 + Math.ceil(report.charts.length / cols) * cardHeight;
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không thể tạo ảnh báo cáo.');
  ctx.scale(2, 2);
  const ink = '#122a46';
  const muted = '#435975';
  const color = (n: number | null) => n === null || !n ? ink : n > 0 ? '#087750' : '#bf193c';
  const text = (str: string, x: number, y: number, size: number, fill = ink, align: CanvasTextAlign = 'left', max = width - 56) => {
    ctx.font = 'bold ' + size + 'px Arial';
    ctx.fillStyle = fill;
    ctx.textAlign = align;
    ctx.fillText(str, x, y, max);
  };
  ctx.fillStyle = '#eef3f8';
  ctx.fillRect(0, 0, width, height);
  text('Báo cáo kế hoạch kinh doanh - TTKD Nguyễn Ảnh Thủ', 26, 45, 30);
  text('Biến động · ' + report.title, 26, 82, 22, muted);
  text('Ngày chốt: ' + report.date.split('-').reverse().join('/'), width - 26, 82, 19, muted, 'right');
  report.charts.forEach((chart, i) => {
    ctx.save();
    ctx.translate(24 + i % cols * (cardWidth + 16), 110 + Math.floor(i / cols) * cardHeight);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.roundRect(0, 0, cardWidth, cardHeight - 16, 14);
    ctx.fill();
    ctx.fillStyle = '#2266b2';
    ctx.fillRect(0, 15, 5, cardHeight - 46);
    text(chart.label, 20, 32, 22);
    text(chart.span || 'Chưa đủ số liệu so sánh', 20, 59, 17, muted);
    text(signed(chart.total) + ' ' + chart.unit, cardWidth - 20, 59, 19, color(chart.total), 'right');
    const values = chart.bars.map(b => b.delta ?? 0);
    const high = Math.max(0, ...values);
    const scale = (cardHeight - 157) / (high - Math.min(...values, 0) || 1);
    const zero = 91 + high * scale;
    const slot = (cardWidth - 24) / values.length;
    ctx.fillStyle = '#a8b7cb';
    ctx.fillRect(12, zero, cardWidth - 24, 1);
    chart.bars.forEach(({ label, delta }, j) => {
      const x = 12 + (j + .5) * slot;
      text(label, x, cardHeight - 31, 16, muted, 'center');
      if (delta === null) return;
      const y = zero - delta * scale;
      ctx.fillStyle = color(delta);
      ctx.fillRect(x - slot * .27, zero, slot * .54, y - zero);
      text(signed(delta), x, y + (delta < 0 ? 20 : -7), 16, color(delta), 'center', slot - 4);
    });
    ctx.restore();
  });
  return saveCanvas(canvas, 'Bien_dong_' + report.range + '_' + report.date, format);
}
