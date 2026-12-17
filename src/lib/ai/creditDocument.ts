import { foldSearch } from '../textFold';

export type CreditDocumentType = 'proposal' | 'valuation' | 'identity';

export function creditDocumentType(value: string): CreditDocumentType | undefined {
  const text = foldSearch(value.slice(0, 12000).replace(/[_./-]+/g, ' '));
  const title = /\b(to ?trinh|ttr|tbkqdg|kqdg|ctdg|(?:thong bao |phieu |bao cao )?(?:ket qua|chung thu|bien ban|bao cao) (?:tham dinh gia|dinh gia)|dinh gia (?:tai san|tsbd|tsdb))\b/.exec(text);
  if (title) return /^(to ?trinh|ttr)$/.test(title[0]) ? 'proposal' : 'valuation';
  if (/^dinh gia\b/.test(text)) return 'valuation';
  if (/^ctd\b/.test(text)) return 'proposal';
  if (/^(cccd|can cuoc)\b/.test(text)) return 'identity';
}
