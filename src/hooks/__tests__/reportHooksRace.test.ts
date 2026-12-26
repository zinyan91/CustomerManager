// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { StoredDebtReport } from '../../lib/api/debtReportApi';
import type { StoredDisbursementReport } from '../../lib/api/disbursementReportApi';
import type { ReconciliationReport } from '../../lib/api/kpiReconciliationApi';
import type { KqkdRecord, KqkdSheet } from '../../types/businessResult';
import { onReportSaved } from '../../lib/reports/reportRefresh';

const mocks = vi.hoisted(() => ({
  fetchDebtReportsAPI: vi.fn(),
  saveDebtReportAPI: vi.fn(),
  deleteDebtReportAPI: vi.fn(),
  fetchDisbursementReportsAPI: vi.fn(),
  deleteDisbursementReportAPI: vi.fn(),
  fetchLoanOfficersAPI: vi.fn(),
  fetchCustomerNamesByCifAPI: vi.fn(),
  fetchReconciliations: vi.fn(),
  saveReconciliations: vi.fn(),
  readReconciliation: vi.fn(),
  fetchKqkdSheetAPI: vi.fn(),
  saveKqkdSheetAPI: vi.fn(),
  fetchIsKqkdEditorAPI: vi.fn(),
}));

vi.mock('../../lib/api/debtReportApi', () => ({
  fetchDebtReportsAPI: mocks.fetchDebtReportsAPI,
  saveDebtReportAPI: mocks.saveDebtReportAPI,
  deleteDebtReportAPI: mocks.deleteDebtReportAPI,
}));

vi.mock('../../lib/api/disbursementReportApi', () => ({
  fetchDisbursementReportsAPI: mocks.fetchDisbursementReportsAPI,
  deleteDisbursementReportAPI: mocks.deleteDisbursementReportAPI,
}));

vi.mock('../../lib/api/loanOfficerApi', () => ({
  fetchLoanOfficersAPI: mocks.fetchLoanOfficersAPI,
}));

vi.mock('../../lib/api/customerNameApi', () => ({
  fetchCustomerNamesByCifAPI: mocks.fetchCustomerNamesByCifAPI,
}));

vi.mock('../../lib/api/kpiReconciliationApi', () => ({
  fetchReconciliations: mocks.fetchReconciliations,
  saveReconciliations: mocks.saveReconciliations,
}));

vi.mock('../../lib/kpiReconciliation', () => ({
  readReconciliation: mocks.readReconciliation,
}));

vi.mock('../../lib/api/businessResultApi', () => ({
  KqkdConflictError: class extends Error {},
  fetchKqkdSheetAPI: mocks.fetchKqkdSheetAPI,
  saveKqkdSheetAPI: mocks.saveKqkdSheetAPI,
  fetchIsKqkdEditorAPI: mocks.fetchIsKqkdEditorAPI,
  fetchKqkdEditorIdsAPI: vi.fn().mockResolvedValue([]),
  addKqkdEditorAPI: vi.fn(),
  removeKqkdEditorAPI: vi.fn(),
}));

vi.mock('../../lib/api/userAdminApi', () => ({
  listAdminUsers: vi.fn().mockResolvedValue([]),
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u-admin' }, isAdmin: true, role: 'master_admin' }),
}));

import { useDebtReport } from '../useDebtReport';
import { useDisbursementReport } from '../useDisbursementReport';
import { useKpiReconciliation } from '../useKpiReconciliation';
import { useBusinessResultSheet } from '../useBusinessResultSheet';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const makeDebt = (period: string): StoredDebtReport => ({
  period,
  fileName: `${period}.xlsx`,
  uploadedAt: '2026-12-01T00:00:00Z',
  uploadedBy: 'u-admin',
  rows: [],
});

const makeDisbursement = (period: string): StoredDisbursementReport => ({
  period,
  fileName: `${period}.xlsx`,
  uploadedAt: '2026-12-01T00:00:00Z',
  uploadedBy: 'u-admin',
  rows: [],
});

const makeReconciliation = (month: string, name: string): ReconciliationReport => ({
  month,
  labels: ['Họ và tên'],
  data: [[name]],
});

const makeSheet = (title: string): KqkdSheet => ({
  title,
  subtitle: '',
  unitNote: 'Triệu đồng',
  columns: [{ id: 'c1', kind: 'value', label: '30/11/2026' }],
  rows: [{ id: 'duNo', label: 'Dư nợ', unit: 'Triệu đồng', sub: false, cumulative: false, values: { c1: 100 } }],
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchCustomerNamesByCifAPI.mockResolvedValue(new Map<string, string>());
  mocks.fetchLoanOfficersAPI.mockResolvedValue({});
  mocks.deleteDebtReportAPI.mockResolvedValue(undefined);
  mocks.deleteDisbursementReportAPI.mockResolvedValue(undefined);
  mocks.saveReconciliations.mockResolvedValue(undefined);
  mocks.fetchIsKqkdEditorAPI.mockResolvedValue(true);
});

afterEach(() => {
  cleanup();
});

describe('H14 — chống race condition và stale closure ở 4 hook báo cáo/KPI', () => {
  it('useDebtReport: bỏ qua phản hồi load cũ và không dùng stale closure khi xóa liên tiếp', async () => {
    const first = deferred<StoredDebtReport[]>();
    const second = deferred<StoredDebtReport[]>();
    mocks.fetchDebtReportsAPI
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);

    const { result } = renderHook(() => useDebtReport());

    let p1!: Promise<void>;
    let p2!: Promise<void>;
    act(() => {
      p1 = result.current.load();
      p2 = result.current.load();
    });

    await act(async () => {
      second.resolve([makeDebt('2026-10-31'), makeDebt('2026-11-30')]);
      await p2;
    });
    expect(result.current.reports.map(r => r.period)).toEqual(['2026-10-31', '2026-11-30']);

    await act(async () => {
      first.resolve([makeDebt('2026-09-30')]);
      await p1;
    });
    expect(result.current.reports.map(r => r.period)).toEqual(['2026-10-31', '2026-11-30']);

    const del1 = deferred<void>();
    const del2 = deferred<void>();
    mocks.deleteDebtReportAPI
      .mockReturnValueOnce(del1.promise)
      .mockReturnValueOnce(del2.promise);

    let r1!: Promise<void>;
    let r2!: Promise<void>;
    act(() => {
      r1 = result.current.removeReport('2026-10-31');
      r2 = result.current.removeReport('2026-11-30');
    });

    await act(async () => {
      del1.resolve();
      await r1;
      del2.resolve();
      await r2;
    });
    expect(result.current.reports).toEqual([]);
    expect(result.current.period).toBeNull();
  });

  it('useDisbursementReport: bỏ qua phản hồi load cũ và không phục hồi kỳ đã xóa khi xóa song song', async () => {
    const first = deferred<StoredDisbursementReport[]>();
    const second = deferred<StoredDisbursementReport[]>();
    mocks.fetchDisbursementReportsAPI
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);

    const { result } = renderHook(() => useDisbursementReport());

    let p1!: Promise<void>;
    let p2!: Promise<void>;
    act(() => {
      p1 = result.current.load();
      p2 = result.current.load('2026-10-31');
    });

    await act(async () => {
      second.resolve([makeDisbursement('2026-10-31'), makeDisbursement('2026-11-30')]);
      await p2;
    });
    expect(result.current.period).toBe('2026-10-31');

    await act(async () => {
      first.resolve([makeDisbursement('2026-08-31')]);
      await p1;
    });
    expect(result.current.reports.map(r => r.period)).toEqual(['2026-10-31', '2026-11-30']);
    expect(result.current.period).toBe('2026-10-31');

    const del1 = deferred<void>();
    const del2 = deferred<void>();
    mocks.deleteDisbursementReportAPI
      .mockReturnValueOnce(del1.promise)
      .mockReturnValueOnce(del2.promise);

    let r1!: Promise<void>;
    let r2!: Promise<void>;
    act(() => {
      r1 = result.current.removeReport('2026-10-31');
      r2 = result.current.removeReport('2026-11-30');
    });

    await act(async () => {
      del1.resolve();
      await r1;
      del2.resolve();
      await r2;
    });
    expect(result.current.reports).toEqual([]);
    expect(result.current.period).toBeNull();
  });

  it('useKpiReconciliation: đổi team khi load đang chạy không ghi đè dữ liệu và kỳ của team mới', async () => {
    mocks.fetchReconciliations.mockImplementation(async (teamId: string) => (
      teamId === 'team-a'
        ? [makeReconciliation('2026-10', 'NV Team A')]
        : [makeReconciliation('2026-11', 'NV Team B')]
    ));
    const saveTeamA = deferred<void>();
    mocks.readReconciliation.mockResolvedValue(makeReconciliation('2026-12', 'NV Mới Team A'));
    mocks.saveReconciliations.mockReturnValueOnce(saveTeamA.promise);

    const { result, rerender } = renderHook(({ teamId }) => useKpiReconciliation(teamId), {
      initialProps: { teamId: 'team-a' },
    });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.report?.month).toBe('2026-10');

    let uploadPromise!: Promise<void>;
    act(() => {
      uploadPromise = result.current.load([new File(['x'], '01122026.xlsx')]);
    });

    await waitFor(() => expect(mocks.saveReconciliations).toHaveBeenCalledWith('team-a', expect.any(Array)));

    rerender({ teamId: 'team-b' });
    await waitFor(() => expect(result.current.report?.month).toBe('2026-11'));
    expect(result.current.loading).toBe(false);

    await act(async () => {
      saveTeamA.resolve();
      await uploadPromise;
    });

    expect(result.current.reports.map(r => r.month)).toEqual(['2026-11']);
    expect(result.current.report?.data[0][0]).toBe('NV Team B');
  });

  it('useBusinessResultSheet: save tăng seq chặn reload cũ đè lên và phát notifyReportSaved', async () => {
    const initial: KqkdRecord = { version: 3, updatedAt: '2026-11-30T00:00:00Z', sheet: makeSheet('Bản cũ') };
    const staleReload = deferred<KqkdRecord>();
    mocks.fetchKqkdSheetAPI
      .mockResolvedValueOnce(initial)
      .mockReturnValueOnce(staleReload.promise);
    mocks.saveKqkdSheetAPI.mockImplementation(async (sheet: KqkdSheet, version: number | null) => ({
      sheet,
      version: (version ?? 0) + 1,
      updatedAt: '2026-12-02T00:00:00Z',
    }));

    const events: unknown[] = [];
    const unsubscribe = onReportSaved(change => events.push(change));

    try {
      const { result } = renderHook(() => useBusinessResultSheet());
      await waitFor(() => expect(result.current.loading).toBe(false));

      act(() => {
        result.current.edit(sheet => ({ ...sheet, title: 'Bản đã lưu' }), { day: '2026-12-01', cifs: ['001'] });
      });

      let reloadPromise!: Promise<void>;
      let saveOk = false;
      act(() => {
        reloadPromise = result.current.reload();
      });

      await act(async () => {
        saveOk = await result.current.save();
      });
      expect(saveOk).toBe(true);
      expect(result.current.sheet?.title).toBe('Bản đã lưu');
      expect(events).toEqual([{ kind: 'kqkd', deposits: true }]);
      expect(mocks.fetchKqkdSheetAPI).toHaveBeenCalledTimes(2);

      await act(async () => {
        staleReload.resolve({ version: 3, updatedAt: '2026-11-30T00:00:00Z', sheet: makeSheet('Phản hồi cũ') });
        await reloadPromise;
      });
      expect(result.current.sheet?.title).toBe('Bản đã lưu');
    } finally {
      unsubscribe();
    }
  });
});
