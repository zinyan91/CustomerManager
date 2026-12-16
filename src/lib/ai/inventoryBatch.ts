import type { AiWriteProposal } from '../../types/ai';
import { foldSearch } from '../textFold';
import { inventoryProposal, STOCK_UNCHANGED, type StockRow } from './inventoryProposal';
import type { StockInput } from './inventoryWorkbook';

export function planStockImport(input: StockInput[], catalog: StockRow[], fallback: string) {
  const changes: AiWriteProposal[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  let unchanged = 0;
  const index = new Map<string, StockRow[]>();
  for (const item of catalog) {
    for (const key of ['c:' + foldSearch(item.Code), 'n:' + foldSearch(item.Name)]) {
      const bucket = index.get(key) ?? [];
      bucket.push(item);
      index.set(key, bucket);
    }
  }
  const groups = [...new Set(catalog.map(r => r.CategoryName))];
  const groupKey = (name: string) => foldSearch(name).replace(/^htk /, '');
  for (const row of input) {
    const matches = index.get(row.maHang ? 'c:' + foldSearch(row.maHang) : 'n:' + foldSearch(row.tenHang)) ?? [];
    const category = row.nhomHang || fallback.trim();
    const groupsFound = groups.includes(category) ? [category] : groups.filter(n => groupKey(n) === groupKey(category));
    if (groupsFound.length > 1) {
      errors.push(row.source + ' · Tên nhóm không rõ.');
      continue;
    }
    const nhomHang = groupsFound[0] ?? category;
    const candidates = nhomHang ? matches.filter(m => m.CategoryName === nhomHang) : matches;
    if (!candidates.length && !nhomHang) {
      errors.push(row.source + ' · Chưa xác định nhóm cho ' + (row.maHang || row.tenHang));
      continue;
    }
    const key = JSON.stringify([foldSearch(nhomHang || candidates[0]?.CategoryName), foldSearch(candidates[0]?.Code || row.maHang)]);
    if (seen.has(key)) {
      errors.push(row.source + ' · Trùng mặt hàng ' + (row.maHang || row.tenHang));
      continue;
    }
    seen.add(key);
    const result = inventoryProposal({ ...row, nhomHang, thaoTacKho: candidates.length ? 'cap-nhat' : 'them' },
      candidates, 'inv_' + crypto.randomUUID());
    if ('proposal' in result) changes.push(result.proposal);
    else if (result.error === STOCK_UNCHANGED) unchanged++;
    else errors.push(row.source + ' · ' + result.error);
  }
  return { changes, errors, unchanged };
}
