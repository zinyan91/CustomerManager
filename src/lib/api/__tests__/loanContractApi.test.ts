import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PAGE_SIZE } from '../paging';

type Result = { data?: unknown; error?: { code?: string; message: string } | null };

function builder(result: Result) {
  const b: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'in', 'is', 'not', 'or', 'lt', 'lte', 'order', 'range', 'limit', 'ilike', 'insert', 'update', 'upsert', 'delete', 'single', 'maybeSingle']) {
    b[m] = vi.fn(() => b);
  }
  b.then = (ok: (v: Result) => unknown, fail: (e: unknown) => unknown) =>
    Promise.resolve({ data: null, error: null, ...result }).then(ok, fail);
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
    rpc: vi.fn(),
  },
}));

import {
  bulkSaveRepaymentSchedulesAPI,
  deleteRepaymentSchedulesByContractAPI,
  deleteRepaymentSchedulesByIdsAPI,
  fetchOverdueSchedulesAPI,
  fetchPaidPrincipalMapAPI,
  saveContractAPI,
  updateRepaymentScheduleAPI,
} from '../loanContractApi';

function enqueue(table: string, ...results: Result[]) {
  const made = results.map(builder);
  queue[table] = [...(queue[table] ?? []), ...made];
  return made;
}

beforeEach(() => {
  vi.clearAllMocks();
  for (const k of Object.keys(queue)) delete queue[k];
});

describe('H6 — loanContractApi phân trang và không bỏ sót kỳ thu thiếu', () => {
  it('fetchPaidPrincipalMapAPI phân trang đọc đủ trên 1.000 hợp đồng', async () => {
    const page1 = Array.from({ length: PAGE_SIZE }, (_, i) => ({
      ContractId: i + 1,
      PaidPrincipal: (i + 1) * 1_000_000,
    }));
    const page2 = [
      { ContractId: PAGE_SIZE + 1, PaidPrincipal: '50000000' },
      { ContractId: PAGE_SIZE + 2, PaidPrincipal: 0 },
    ];
    const [b1, b2] = enqueue('ContractPaidPrincipal', { data: page1 }, { data: page2 });

    const map = await fetchPaidPrincipalMapAPI();

    expect(b1.order).toHaveBeenCalledWith('ContractId', { ascending: true });
    expect(b1.range).toHaveBeenCalledWith(0, PAGE_SIZE - 1);
    expect(b2.range).toHaveBeenCalledWith(PAGE_SIZE, PAGE_SIZE * 2 - 1);
    expect(Object.keys(map)).toHaveLength(PAGE_SIZE + 2);
    expect(map[1]).toBe(1_000_000);
    expect(map[PAGE_SIZE + 1]).toBe(50_000_000);
    expect(map[PAGE_SIZE + 2]).toBe(0);
  });

  it('fetchOverdueSchedulesAPI phân trang trong lô HĐ và giữ lại kỳ IsPaid=true nhưng thu thiếu gốc/lãi/phạt', async () => {
    const page1 = Array.from({ length: PAGE_SIZE }, (_, i) => ({
      ContractId: 1,
      DueDate: '2026-01-15',
      IsPaid: false,
      PrincipalAmount: 1_000_000,
      InterestAmount: 200_000,
      OverdueInterestAmount: 0,
      ActualPaidPrincipal: null,
      ActualPaidInterest: null,
      PrepaidPrincipalAmount: 0,
      PeriodNumber: i + 1,
    }));
    const page2 = [
      {
        ContractId: 1,
        DueDate: '2025-06-15',
        IsPaid: true,
        PrincipalAmount: 5_420_000,
        InterestAmount: 3_827_218,
        OverdueInterestAmount: 17_819,
        ActualPaidPrincipal: 5_420_000,
        ActualPaidInterest: 358_140,
        PrepaidPrincipalAmount: 0,
      },
      {
        ContractId: 1,
        DueDate: '2025-07-15',
        IsPaid: true,
        PrincipalAmount: 5_420_000,
        InterestAmount: 3_668_121,
        OverdueInterestAmount: 0,
        ActualPaidPrincipal: 1_911,
        ActualPaidInterest: 0,
        PrepaidPrincipalAmount: 0,
      },
      {
        ContractId: 1,
        DueDate: '2025-05-15',
        IsPaid: true,
        PrincipalAmount: 5_420_000,
        InterestAmount: 3_827_218,
        OverdueInterestAmount: 17_819,
        ActualPaidPrincipal: 5_420_000,
        ActualPaidInterest: 3_845_037,
        PrepaidPrincipalAmount: 0,
      },
      {
        ContractId: 1,
        DueDate: '2025-04-15',
        IsPaid: true,
        PrincipalAmount: 900_470_000,
        InterestAmount: 20_843_138,
        OverdueInterestAmount: 0,
        ActualPaidPrincipal: 0,
        ActualPaidInterest: 0,
        PrepaidPrincipalAmount: 888_000_000,
      },
      {
        ContractId: 1,
        DueDate: '2025-03-15',
        IsPaid: true,
        PrincipalAmount: 900_470_000,
        InterestAmount: 20_843_138,
        OverdueInterestAmount: 0,
        ActualPaidPrincipal: 12_470_000,
        ActualPaidInterest: 20_843_138,
        PrepaidPrincipalAmount: 888_000_000,
      },
    ];
    const [b1, b2] = enqueue('RepaymentSchedules', { data: page1 }, { data: page2 });

    const rows = await fetchOverdueSchedulesAPI([1], '2026-08-05');

    expect(b1.or).toHaveBeenCalledWith('IsPaid.is.null,IsPaid.eq.false,ActualPaidPrincipal.gt.0,ActualPaidInterest.gt.0');
    expect(b1.order).toHaveBeenCalledWith('Id', { ascending: true });
    expect(b1.range).toHaveBeenCalledWith(0, PAGE_SIZE - 1);
    expect(b2.range).toHaveBeenCalledWith(PAGE_SIZE, PAGE_SIZE * 2 - 1);
    expect(rows).toHaveLength(PAGE_SIZE + 2);
    expect(rows.slice(PAGE_SIZE).map((r) => r.DueDate)).toEqual(['2025-06-15', '2025-07-15']);
  });
});

describe('M11 — loanContractApi chặn nuốt lỗi RLS trả 0 dòng', () => {
  it('bulkSaveRepaymentSchedulesAPI báo lỗi khi upsert trả thiếu dòng', async () => {
    const [ups] = enqueue('RepaymentSchedules', { data: [{ Id: 1 }] });

    await expect(
      bulkSaveRepaymentSchedulesAPI([{ Id: 1, IsPaid: true }, { Id: 2, IsPaid: true }])
    ).rejects.toThrow(/Không cập nhật đủ lịch trả nợ/);
    expect(ups.select).toHaveBeenCalledWith('Id');
  });

  it('bulkSaveRepaymentSchedulesAPI fallback update báo lỗi khi trả 0 dòng', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      enqueue('RepaymentSchedules', { error: { message: 'upsert denied' } });
      const [upd] = enqueue('RepaymentSchedules', { data: [] });

      await expect(
        bulkSaveRepaymentSchedulesAPI([{ Id: 42, IsPaid: true }])
      ).rejects.toThrow(/Không cập nhật được kỳ trả nợ #42/);
      expect(upd.select).toHaveBeenCalledWith('Id');
    } finally {
      errSpy.mockRestore();
    }
  });

  it('deleteRepaymentSchedulesByIdsAPI báo lỗi khi ids không rỗng nhưng trả 0 dòng', async () => {
    const [del] = enqueue('RepaymentSchedules', { data: [] });

    await expect(deleteRepaymentSchedulesByIdsAPI([11, 12])).rejects.toThrow(/Không xoá được kỳ trả nợ/);
    expect(del.select).toHaveBeenCalledWith('Id');
  });

  it('deleteRepaymentSchedulesByContractAPI cho qua khi hợp đồng vốn có 0 kỳ', async () => {
    const [del, check] = enqueue('RepaymentSchedules', { data: [] }, { data: [] });

    await expect(deleteRepaymentSchedulesByContractAPI(99)).resolves.toBeUndefined();
    expect(del.select).toHaveBeenCalledWith('Id');
    expect(check.limit).toHaveBeenCalledWith(1);
  });

  it('deleteRepaymentSchedulesByContractAPI báo lỗi khi delete trả 0 dòng nhưng lịch vẫn còn (bị RLS chặn)', async () => {
    enqueue('RepaymentSchedules', { data: [] }, { data: [{ Id: 501 }] });

    await expect(deleteRepaymentSchedulesByContractAPI(99)).rejects.toThrow(/không có quyền xoá lịch trả nợ/);
  });

  it('saveContractAPI (update) và updateRepaymentScheduleAPI báo lỗi khi trả 0 dòng', async () => {
    enqueue('LoanContracts', { data: [] });
    await expect(saveContractAPI({ Id: 10, CurrentBalance: 100_000_000 })).rejects.toThrow(/không có quyền sửa/);

    enqueue('RepaymentSchedules', { data: [] });
    await expect(updateRepaymentScheduleAPI({ Id: 20, IsPaid: true })).rejects.toThrow(/không có quyền sửa/);
  });
});
