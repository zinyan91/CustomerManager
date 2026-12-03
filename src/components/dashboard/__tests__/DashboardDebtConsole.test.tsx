// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { DashboardDebtConsole } from '../DashboardDebtConsole';
import { debtHighlight } from '../../../lib/dashboard/leaderReports';
import type { DebtReportRow } from '../../../types/debtReport';

afterEach(cleanup);

const row = (code: string, name: string, group: number, debt: number): DebtReportRow => ({
  customerCode: code, customerName: name, selfGroup: group, cicGroup: group, totalDebt: debt,
  provisionThisMonth: 0, provisionLastMonth: 0, provisionDelta: 0, higherGroupLender: '', period: null,
});

const data = debtHighlight([
  { period: '2026-11-30', fileName: 'a', rows: [row('1', 'An', 1, 100), row('2', 'Bình', 2, 200), row('3', 'Cường', 3, 300)] },
  { period: '2026-10-31', fileName: 'b', rows: [row('1', 'An', 1, 100), row('2', 'Bình', 1, 200), row('3', 'Cường', 3, 300)] },
])!;

const names = () => within(screen.getByRole('table')).queryAllByText(/^(An|Bình|Cường)$/).map(e => e.textContent);

describe('DashboardDebtConsole', () => {
  it('mặc định hiện tất cả, nhóm cao trước; bấm thẻ nhóm thì lọc đúng nhóm đó', () => {
    render(<DashboardDebtConsole data={data} />);
    expect(names()).toEqual(['Cường', 'Bình', 'An']);
    fireEvent.click(screen.getByText('Nhóm 3', { selector: 'span' }));
    expect(names()).toEqual(['Cường']);
    expect(screen.getByRole('button', { name: 'Nhóm 3' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('lọc chuyển nhóm xấu hơn và tìm không dấu', () => {
    render(<DashboardDebtConsole data={data} />);
    fireEvent.click(screen.getByRole('button', { name: 'Chuyển nhóm xấu hơn' }));
    expect(names()).toEqual(['Bình']);
    fireEvent.click(screen.getByRole('button', { name: 'Tất cả' }));
    fireEvent.change(screen.getByLabelText('Tìm khách hàng'), { target: { value: 'cuong' } });
    expect(names()).toEqual(['Cường']);
  });
});
