// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useDepartmentDashboard } from '../useDepartmentDashboard';
import { notifyReportSaved } from '../../lib/reports/reportRefresh';
import { fetchLatestDepartmentImport } from '../../lib/api/departmentReportsApi';

vi.mock('../../lib/api/departmentReportsApi', () => ({
  fetchLatestDepartmentImport: vi.fn(),
  fetchCustomerManagers: async () => [{ customerCode: '01', officerCode: 'NV' }],
  fetchDepartmentDebtReports: async () => [{ period: '2026-11-30', rows: [] }],
}));

it('khi lưu KQKD, KPI, nhân sự và phân bổ theo nhóm cùng đổi kỳ', async () => {
  const imported = vi.mocked(fetchLatestDepartmentImport);
  const rows = [{ customerCode: '1', officerCode: '', group: 0, totalDebt: 540, loanType: 'CV bo sung VKD quy mo nho' }];
  imported.mockResolvedValueOnce({ day: '2026-11-01', rows }).mockResolvedValue({ day: '2026-12-15', rows });
  const block = { data: null, error: null };
  const leader = { debt: block, disbursement: block, officers: { NV: 'An' } };
  const { result, unmount } = renderHook(() => useDepartmentDashboard(leader));
  await waitFor(() => expect(result.current.officerPeriod).toBe('2026-11-30'));
  act(() => notifyReportSaved({ kind: 'kqkd' }));
  await waitFor(() => expect(result.current.officerPeriod).toBe('2026-12-15'));
  expect(result.current.officerDebt).toMatchObject({
    rows: [{ name: 'An', unclassified: 540, group1: 0 }], totals: { total: 540 },
  });
  expect(result.current.debt).toMatchObject({
    period: '2026-12-15', stats: expect.arrayContaining([{ group: 0, count: 1, amount: 540 }]),
    methods: expect.arrayContaining([{ method: 'Hạn mức tín dụng', count: 1, amount: 540 }]),
  });
  unmount();
});
