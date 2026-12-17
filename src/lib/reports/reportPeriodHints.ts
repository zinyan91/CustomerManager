import { foldSearch } from '../textFold';

function validDay(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month-1, day));
  return date.getUTCMonth() === month-1 && date.getUTCDate() === day ? date.toISOString().slice(0,10) : null;
}

export function reportPeriodHints(question: string, today: string) {
  const text = foldSearch(question);
  const [year, month] = today.split('-').map(Number);
  const hints = new Set<string>();
  const recentYear = (m: number) => m > month ? year-1 : year;
  for (const match of text.matchAll(/\b\d{4}-(?:0[1-9]|1[0-2])(?:-\d{2})?\b/g)) hints.add(match[0]);
  for (const match of text.matchAll(/\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}))?\b/g)) {
    const [, d, m, y] = match;
    if (match.index >= 5 && /\d{4}-$/.test(text.slice(0,match.index))) continue;
    const day = validDay(y ? Number(y) : recentYear(+m), +m, +d);
    if (day) hints.add(day);
  }
  for (const match of text.matchAll(/\b(?:thang|t)\s*(1[0-2]|0?[1-9])\b(?:[ /-]+(?:nam )?(\d{4}))?/g)) {
    const [, m, y] = match;
    hints.add(String(y ?? recentYear(+m)) + '-' + m.padStart(2,'0'));
  }
  if (/\bhom qua\b/.test(text)) hints.add(new Date(Date.parse(today)-86400000).toISOString().slice(0,10));
  if (/\bthang (truoc|vua roi)\b/.test(text)) hints.add(new Date(Date.UTC(year, month-2,1)).toISOString().slice(0,7));
  if (/\bthang nay\b/.test(text)) hints.add(today.slice(0,7));
  if (/\bhom nay\b/.test(text) && hints.size < 2) hints.add(today);
  return [...hints].sort();
}
