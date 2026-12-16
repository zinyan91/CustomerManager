import { foldSearch } from '../textFold';

export function requestedPages(question: string, count: number): number[] | undefined {
  const q = foldSearch(question);
  if (/toan bo|tat ca|ca tai lieu|tung trang|moi trang|bao nhieu trang/.test(q)) return;
  const normalized = q.replace(/(\d+)\s*(den|va|[-–—])\s*trang\s*/g, '$1 $2 ');
  const matches = [...normalized.matchAll(/\btrang\s+(?:so\s+)?(\d+(?:\s*(?:[-–—,]|den|va)\s*\d+)*)/g)];
  if (!matches.length) return;
  const pages = new Set<number>();
  for (const [, list] of matches) {
    for (const range of list.split(/,|va/)) {
      const [start, end = start] = range.split(/[-–—]|den/).map(Number);
      if (!(start >= 1 && end >= start && end <= count)) return;
      for (let i = start; i <= end; i++) pages.add(i);
    }
  }
  return [...pages].sort((a, b) => a - b);
}

export function relevantPages(question: string, pages: string[]): number[] {
  const all = pages.map((_, i) => i + 1);
  const selected = requestedPages(question, pages.length);
  if (selected) return selected;
  const q = foldSearch(question);
  if (/toan bo|tat ca|tong hop|tom tat|so sanh|doi chieu|tung trang|\btrang\s+\d/.test(q)) return all;
  const phrase = q.match(/["“]([^"”]{3,})["”]/)?.[1] ??
    q.match(/(?:tim|tra cuu|noi dung ve|quy dinh ve)\s+([^?.!]{4,})[?.!]*$/)?.[1];
  if (!phrase?.trim() || /[“”"][^“”"]+[“”"].*[“”"]/.test(q)) return all;
  const hits = all.filter(n => pages[n - 1] && foldSearch(pages[n - 1]).includes(phrase.trim()));
  if (!hits.length) return all;
  return all.filter(n => !pages[n - 1] || hits.includes(n) || hits.includes(n - 1) || hits.includes(n + 1));
}
