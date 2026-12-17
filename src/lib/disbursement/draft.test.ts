// @vitest-environment jsdom
import { it, expect } from 'vitest';
import { createDraft, patchDraft, copyDraft, documentsFor } from './draft';
import { parseMoneyInput } from '../utils';

it('cặp chứng từ dùng chung hàng hóa và không ghi đè khi nhân bản', () => {
  const d = createDraft(['sale_contract', 'bang_ke'], true);
  expect(d.payload.selected).toEqual(documentsFor(['sale_contract', 'bang_ke'], true));
  expect(d.payload.selected).toHaveLength(5);
  const copy = copyDraft({ ...d, revision: 2 });
  expect(copy.id).not.toBe(d.id);
  expect(copy.revision).toBe(0);
});
it('giữ tổng hàng, vốn tự có và các kỳ sau khi sửa số tiền', () => {
  const d = createDraft(['sale_contract'], false);
  const p = patchDraft(d.payload, {
    items: [{ id: '1', name: 'A', unit: 'kg', quantity: 2.5, price: 200000 }],
    disbursementAmount: '400000',
  });
  expect(parseMoneyInput(p.common.totalAmount)).toBe(500000);
  expect(p.common.stages.map((s) => parseMoneyInput(s.amount))).toEqual([100000, 400000]);
  expect(patchDraft(p, { disbursementAmount: '500000' }).common.stages[0].amount).toBe('0');
  expect(patchDraft(p, { items: [] }).common.totalAmount).toBe('0');
});
