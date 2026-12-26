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

const equivalents = [
  ['tai san bao dam', 'tai san dam bao', 'tsbd', 'tsdb', 'tai san the chap'],
  ['han muc tin dung', 'hmtd', 'han muc cap tin dung'],
  ['hop dong tin dung', 'hdtd'],
  ['khe uoc nhan no', 'kunn'],
  ['bao cao tai chinh', 'bctc'],
  ['thu nhap', 'nguon thu', 'nguon tra no'],
  ['du no', 'so du cap tin dung'],
];

function searchable(text: string) {
  return foldSearch(text.replace(/\|/g, ' '));
}

export function searchTerms(question: string) {
  const q = foldSearch(question);
  if (/toan bo|tat ca|tong hop|tom tat|so sanh|doi chieu|tung trang|moi trang|ca tai lieu|bao nhieu trang|\btrang\s+(?:so\s+)?\d/.test(q)) return;
  const exact = q.match(/["“]([^"”]{3,})["”]/)?.[1];
  const phrase = exact ??
    q.match(/(?:tim|tra cuu|noi dung ve|quy dinh ve)\s+(?:thong tin (?:ve )?)?([^?.!]{4,})[?.!]*$/)?.[1];
  if (!phrase?.trim() || /[“”"][^“”"]+[“”"].*[“”"]/.test(q)) return;
  return exact ? [phrase.trim()] : equivalents.find(group => group.includes(phrase.trim())) ?? [phrase.trim()];
}

export function relevantPages(question: string, pages: string[], preserve: boolean[] = []): number[] {
  const all = pages.map((_, i) => i + 1);
  const selected = requestedPages(question, pages.length);
  if (selected) return selected;
  const terms = searchTerms(question);
  if (!terms) return all;
  const hits = all.filter(n => {
    const text = searchable(pages[n - 1]);
    return terms.some(term => text.includes(term));
  });
  if (!hits.length) return all;
  return all.filter(n => preserve[n - 1] || !pages[n - 1] || hits.includes(n) || hits.includes(n - 1) || hits.includes(n + 1));
}
