// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { SavingsPortfolioWorkspace } from '../../savingsPledge/SavingsPortfolioWorkspace';

vi.mock('../../../lib/api/loanOfficerApi', () => ({ fetchLoanOfficersAPI: async () => ({}) }));

it('thẻ đáo hạn lọc đúng ngày, cộng số dư đã lọc và bấm lại để bỏ chọn', async () => {
  const dates = ['2026-12-17', '2026-12-22', '2026-12-23', '2027-01-02', '2027-01-17', null];
  const rows = dates.map((maturityDate, i) => ({
    id: String(i), customerId: 1, number: 'STK' + i, rate: 5, balanceVnd: i + 1, openDate: null, maturityDate,
  }));
  const view = render(<SavingsPortfolioWorkspace rows={rows} customers={[]} period={null}
    today="2026-12-17" selectedId={null} maturityCards />);
  const cards = within(screen.getByRole('group', {name: 'Lọc sổ theo ngày đáo hạn'}));
  expect(cards.getAllByRole('button', {name: /1 sổ/})).toHaveLength(4);
  const card = cards.getByRole('button', {name: /1–5 ngày/});
  fireEvent.click(card);
  const table = within(await screen.findByRole('table', {name: 'Sổ tiết kiệm'}));
  expect(table.getByText('STK1')).toBeTruthy();
  expect(table.queryByText('STK2')).toBeNull();
  expect(table.getByText('Tổng còn hiệu lực').parentElement?.textContent).toContain('2');
  fireEvent.click(card);
  expect(table.getByText('STK5')).toBeTruthy();
  expect(table.getByText('Tổng còn hiệu lực').parentElement?.textContent).toContain('21');
  fireEvent.change(screen.getByRole('searchbox'), {target: {value: 'STK3'}});
  expect(cards.getByRole('button', {name: /16–30 ngày\s*1 sổ/})).toBeTruthy();
  expect(cards.getAllByRole('button', {name: /0 sổ/})).toHaveLength(3);
  view.unmount();
});
