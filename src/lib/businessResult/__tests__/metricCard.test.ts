import { expect, it } from 'vitest';
import { metricCard, selectCards } from '../metricCard';
import { previewResults } from '../previewResults';

it('dùng cùng thứ tự và số hiển thị cho thẻ trên màn hình và bản xuất', () => {
  const cards = selectCards(previewResults('2026-12-16').metrics);
  expect(cards.map(c => c.id)).toEqual(['huyDong', 'duNo', 'casa', 'the', 'baoHiem', 'soKh']);
  const card = metricCard({ ...cards[0], gap: -5, percent: 105, dayDelta: null, weekDelta: 0 });
  expect(card.items.map(i => i.text)).toEqual(['—', '0', '+56,9', '5']);
  expect(card.items[3].label).toBe('Vượt kế hoạch');
  expect(card.progress).toBe(100);
  expect(card.percent).toBe('105%');
});
