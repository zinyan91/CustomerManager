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

it('phối hợp lọc gửi mới và ngày đáo hạn, chọn tất cả vẫn giữ lọc ngày', async () => {
  const rows = (['new','existing','unknown','renewed'] as const).map((depositKind, i) => ({
    depositKind, id: String(i), customerId: 1, number: 'S' + i, rate: 5, balanceVnd: 1e9,
    openDate: '2026-12-12', maturityDate: i < 2 ? '2026-12-20' : '2027-01-20',
  }));
  const view = render(<SavingsPortfolioWorkspace rows={rows} customers={[]} period="2026-12-16"
    previousPeriod="2026-12-06" today="2026-12-17" selectedId={null} maturityCards />);
  fireEvent.click(await screen.findByRole('button', { name: /Gửi mới/ }));
  expect(screen.queryByText('S1')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /1–5 ngày/ }));
  fireEvent.click(screen.getByRole('button', { name: /Tất cả/ }));
  expect(screen.getByText('S1')).toBeTruthy();
  expect(screen.queryByText('S2')).toBeNull();
  view.unmount();
});
