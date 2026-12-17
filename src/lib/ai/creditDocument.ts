import { foldSearch } from '../textFold';

export type CreditDocumentType = 'proposal' | 'valuation' | 'identity' | 'contract';

export function creditDocumentType(value: string): CreditDocumentType | undefined {
  const text = foldSearch(value.slice(0, 12000).replace(/[_./-]+/g, ' '));
  if (/^(?:(?:ctd|\d+) )?(?:hdtd|hop dong tin dung)\b/.test(text) ||
      (/\b(?:hdtd|hop dong tin dung) (?:han muc|tung lan)\b/.test(text) && !/\b(to ?trinh|ttr)\b/.test(text))) return 'contract';
  const title = /\b(to ?trinh|ttr|tbkqdg|kqdg|ctdg|(?:thong bao |phieu |bao cao )?(?:ket qua|chung thu|bien ban|bao cao) (?:tham dinh gia|dinh gia)|dinh gia (?:tai san|tsbd|tsdb))\b/.exec(text);
  if (title) return /^(to ?trinh|ttr)$/.test(title[0]) ? 'proposal' : 'valuation';
  if (/^dinh gia\b/.test(text)) return 'valuation';
  if (/\b(phap ly (khach ?hang|kh)|ho so (nhan than|cu tru)|giay (chung nhan |dang ky )?ket hon|vneid)\b/.test(text)) return 'identity';
  if (/^(cccd|can cuoc)\b/.test(text)) return 'identity';
}
