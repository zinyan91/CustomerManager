import { expect, it } from 'vitest';
import { emptyCommon, contractParties } from '../dossier';
import { updateStatementItem } from '../updateStatementItem';

it('chỉ cập nhật kỳ đã chọn, giữ số 0 và không sửa mảng ban đầu', () => {
  const row = { id: 'a', code: '100', name: 'Tiền', currentPeriod: 12, previousPeriod: 34 };
  const other = { ...row, id: 'b' };
  const next = updateStatementItem([row, other], 'a', 'previousPeriod', 0);
  expect(next[0]).toEqual({ ...row, previousPeriod: 0 });
  expect(next[1]).toBe(other);
  expect(row.previousPeriod).toBe(34);
});

it('chỉ đưa sáu trường của đúng bên vào hợp đồng', () => {
  const common = emptyCommon();
  const a = { name: 'A', cccd: '01', cccdDate: '2024-01-02', cccdPlace: 'HN', address: 'A1', birthYear: '1990' };
  const b = { ...a, name: 'B', cccd: '02' };
  common.partyA = { ...a, cif: '1234' };
  common.partyB = { ...b, phone: '123' };
  expect(contractParties(common)).toEqual({ partyA: a, partyB: b });
});
