import { expect, it } from 'vitest';
import { belongsToCredit } from '../creditCustomers';

it.each([
  [false, false, false, true],
  [false, true, false, false],
  [false, false, true, false],
  [false, true, true, false],
  [true, true, false, true],
  [true, false, true, true],
  [true, true, true, true],
  [true, false, false, true],
])('danh mục tín dụng khi vay=%s, gửi=%s, cầm cố=%s', (HasLoan, HasDeposit, HasPledge, expected) => {
  expect(belongsToCredit({ HasLoan, HasDeposit, HasPledge })).toBe(expected);
});
