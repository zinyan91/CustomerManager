import { foldSearch } from '../textFold';
import type { Customer } from '../../types';

const words = (value: string) => foldSearch(value).replace(/[^a-z0-9]+/g, ' ').trim();

export function archiveQuery(message: string) {
  const text = words(message);
  if (!/\bkho( luu tru)?\b/.test(text) || !/\b(tim|quet|doc|lay|tra cuu)\b/.test(text) ||
      /\b(khong|dung quet|dung tim|dung doc|chi liet ke|huong dan|lam sao|the nao)\b/.test(text)) return;
  const target = text.replace(/\b(?:(?:trong|tu|vao|o) )?kho(?: luu tru)?\b/g, ' ').replace(/ +/g, ' ').trim()
    .match(/\b(?:ho so|khach hang|kh|cif) (.+)$/)?.[1]
    ?.replace(/^(?:cua )?(?:khach hang |kh )?(?:ten |cif )?/, '')
    .replace(/ (?:va |roi |de )?(?:tu )?(?:quet|doc|cap nhat|trich xuat|giup|cho toi|nhe)\b.*$/, '').trim();
  if (target && (/^\d+$/.test(target) || /^[a-z]+(?: [a-z]+)+$/.test(target))) return target;
}

export function archiveIdentity(query: string, customers: Customer[]) {
  const byCif = /^\d+$/.test(query);
  const matches = customers.filter(c => byCif ? c.CifKh?.trim() === query : words(c.FullName) === query);
  if (matches.length > 1) {
    throw new Error('Có nhiều khách hàng trùng thông tin. Vui lòng ghi rõ CIF trong yêu cầu tìm hồ sơ. ' +
      matches.map(c => c.CifKh).filter(Boolean).join(', '));
  }
  return { name: byCif ? '' : query, cif: byCif ? query : matches[0]?.CifKh?.trim() || '' };
}

export function matchesArchivePath(path: string, identity: ReturnType<typeof archiveIdentity>) {
  const segments = path.split('/').map(words);
  const has = (key: string) => key && segments.some(s => (' ' + s + ' ').includes(' ' + key + ' '));
  if (has(identity.cif)) return true;
  if (identity.cif && segments.some(s => /\bcif \d+\b/.test(s))) return false;
  return Boolean(has(identity.name));
}
