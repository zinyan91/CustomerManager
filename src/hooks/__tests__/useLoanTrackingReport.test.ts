// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { LoanTrackingPeriod, LoanTrackingRow } from '../../types/loanTracking';
import { notifyReportSaved } from '../../lib/reports/reportRefresh';

const apiMocks = vi.hoisted(() => ({
  fetchLoanTrackingPeriods: vi.fn(),
  fetchLoanTrackingRowsWithKunn: vi.fn(),
  fetchCustomerNamesByCifAPI: vi.fn(),
}));

vi.mock('../../lib/api/loanTrackingApi', () => ({
  fetchLoanTrackingPeriods: apiMocks.fetchLoanTrackingPeriods,
  fetchLoanTrackingRowsWithKunn: apiMocks.fetchLoanTrackingRowsWithKunn,
}));

vi.mock('../../lib/api/customerNameApi', () => ({
  fetchCustomerNamesByCifAPI: apiMocks.fetchCustomerNamesByCifAPI,
}));

import { resolveLoanTrackingPeriod, useLoanTrackingReport } from '../useLoanTrackingReport';

const PERIODS: LoanTrackingPeriod[] = [
  { period: '2026-12-10', rowCount: 2, uploadedAt: '2026-12-10T01:00:00Z' },
  { period: '2026-12-08', rowCount: 1, uploadedAt: '2026-12-08T01:00:00Z' },
];

const makeRow = (customerCode: string): LoanTrackingRow => ({
  unitCode: '2002',
  customerCode,
  customerName: `KH ${customerCode}`,
  account: `TK-${customerCode}`,
  rate: 8,
  balance: 100,
  convertedBalance: 100,
  maturity: null,
  nextRateDate: null,
  nextDueDate: null,
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('resolveLoanTrackingPeriod', () => {
  it('ưu tiên kỳ yêu cầu nếu tồn tại, sau đó giữ kỳ hiện tại rồi mới về kỳ đầu', () => {
    expect(resolveLoanTrackingPeriod(PERIODS, '2026-12-08', '2026-12-10')).toBe('2026-12-08');
    expect(resolveLoanTrackingPeriod(PERIODS, '2026-11-01', '2026-12-08')).toBe('2026-12-08');
    expect(resolveLoanTrackingPeriod(PERIODS, undefined, '2026-11-01')).toBe('2026-12-10');
    expect(resolveLoanTrackingPeriod([], '2026-12-08', '2026-12-10')).toBe('');
  });
});

describe('useLoanTrackingReport', () => {
  it('chuyển sang đúng kỳ refresh.period khi nhận sự kiện lưu báo cáo khoản vay', async () => {
    apiMocks.fetchLoanTrackingPeriods.mockResolvedValue(PERIODS);
    apiMocks.fetchCustomerNamesByCifAPI.mockResolvedValue(new Map());
    apiMocks.fetchLoanTrackingRowsWithKunn.mockImplementation(async (period: string) => (
      period === '2026-12-08' ? [makeRow('008')] : [makeRow('010')]
    ));

    const { result } = renderHook(() => useLoanTrackingReport());

    await waitFor(() => {
      expect(result.current.selectedPeriod).toBe('2026-12-10');
      expect(result.current.rows.map(r => r.customerCode)).toEqual(['010']);
    });

    act(() => {
      notifyReportSaved({ kind: 'loan-tracking', period: '2026-12-08' });
    });

    await waitFor(() => {
      expect(result.current.selectedPeriod).toBe('2026-12-08');
      expect(result.current.rows.map(r => r.customerCode)).toEqual(['008']);
    });
  });
});
