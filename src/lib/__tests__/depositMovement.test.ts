import { expect, it } from 'vitest';
import { classifyDeposits } from '../depositMovement';
import { combineSavingsPortfolio } from '../savingsPortfolio';

const account = { CustomerId: 1, Account: '01', CoreAccount: '01', BalanceVnd: 100, InterestPercent: 5,
  OpenDate: '2026-11-10', MaturityDate: '2026-12-10' };
const current = { ...account, MaturityDate: '2027-01-10' };
function classify(now = current, old = [account]) {
  return classifyDeposits(combineSavingsPortfolio([], [now]),
    { period: '2026-12-16', accounts: [now] }, { period: '2026-12-06', accounts: old })[0].depositKind;
}
it('phân biệt mở mới với sổ cũ lần đầu được ghi nhận', () => {
  expect(classify({ ...current, OpenDate: '2026-12-16' }, [])).toBe('new');
  expect(classify(current, [])).toBe('unknown');
});
it('đối chiếu cùng khách hàng, ngày mở và ngày đến hạn của kỳ trước', () => {
  expect(classify()).toBe('renewed');
  expect(classify(current, [current])).toBe('existing');
  expect(classify(current, [{ ...account, MaturityDate: '2026-12-17' }])).toBe('unknown');
  expect(classify(current, [{ ...account, CustomerId: 2 }])).toBe('unknown');
});
