import { beforeEach, describe, expect, it, vi } from 'vitest';

type Result = { data?: unknown; count?: number | null; error?: { code?: string; message: string } | null };

function builder(result: Result) {
  const b: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'in', 'not', 'ilike', 'order', 'range', 'insert', 'update', 'delete', 'single', 'maybeSingle']) {
    b[m] = vi.fn(() => b);
  }
  b.then = (ok: (v: Result) => unknown, fail: (e: unknown) => unknown) =>
    Promise.resolve({ data: null, count: null, error: null, ...result }).then(ok, fail);
  return b as Record<string, ReturnType<typeof vi.fn>> & PromiseLike<Result>;
}

const queue: Record<string, ReturnType<typeof builder>[]> = {};
const fromMock = vi.fn((table: string) => {
  const next = queue[table]?.shift();
  if (!next) throw new Error(`Không có builder giả cho bảng ${table}`);
  return next;
});

vi.mock('../../supabase', () => ({
  supabase: {
    from: (table: string) => fromMock(table),
    auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null } }) },
  },
}));

import { deleteCustomerAPI, fetchCustomerLinkCountsAPI, saveCustomerAPI } from '../customerApi';

function enqueue(table: string, ...results: Result[]) {
  const made = results.map(builder);
  queue[table] = [...(queue[table] ?? []), ...made];
  return made;
}

beforeEach(() => {
  vi.clearAllMocks();
  for (const k of Object.keys(queue)) delete queue[k];
});

describe('Med 5 — fetchCustomerLinkCountsAPI đếm đủ SavingsBooks và PledgeLoans', () => {
  it('trả về đủ 7 loại liên kết gồm cả PledgeLoans và SavingsBooks', async () => {
    enqueue('LoanContracts', { count: 1 });
    enqueue('CreditContracts', { count: 2 });
    enqueue('Collaterals', { count: 3 });
    enqueue('CardContracts', { count: 4 });
    enqueue('MortgageContracts', { count: 5 });
    enqueue('PledgeLoans', { count: 6 });
    enqueue('SavingsBooks', { count: 7 });

    const counts = await fetchCustomerLinkCountsAPI(42);

    expect(counts).toEqual({
      kunn: 1,
      hdtd: 2,
      collaterals: 3,
      cards: 4,
      mortgages: 5,
      pledgeLoans: 6,
      savingsBooks: 7,
    });
  });

  it('deleteCustomerAPI chặn xóa khi khách hàng chỉ còn SavingsBooks hoặc PledgeLoans', async () => {
    enqueue('LoanContracts', { count: 0 });
    enqueue('CreditContracts', { count: 0 });
    enqueue('Collaterals', { count: 0 });
    enqueue('CardContracts', { count: 0 });
    enqueue('MortgageContracts', { count: 0 });
    enqueue('PledgeLoans', { count: 1 });
    enqueue('SavingsBooks', { count: 2 });

    await expect(deleteCustomerAPI(42)).rejects.toThrow(/1 khoản vay cầm cố, 2 sổ tiết kiệm/);
    expect(fromMock).not.toHaveBeenCalledWith('Customers');
  });

  it('saveCustomerAPI vẫn giữ nguyên cơ chế khóa lạc quan ProfileVersion', async () => {
    enqueue('Customers', { data: [] });

    await expect(
      saveCustomerAPI({ Id: 10, CifKh: '001', FullName: 'NGUYEN A' })
    ).rejects.toThrow(/Thiếu phiên bản hồ sơ/);
  });
});
